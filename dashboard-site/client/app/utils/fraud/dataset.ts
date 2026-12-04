import type { ParsedDataset, RawTransaction } from './types'

export const SUPPORTED_EXTENSIONS = ['csv', 'xlsx'] as const

export class DatasetError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DatasetError'
  }
}

export interface ParseOptions {
  /** Default 25 MB. */
  maxFileSizeMb?: number
  /** Default 300,000 rows. */
  maxRows?: number
}

type Row = Record<string, string>
interface Table {
  headers: string[]
  rows: Row[]
}

// Header names we recognise (compared lowercase with punctuation removed).
const ID_ALIASES = ['transactionid', 'txnid', 'transid', 'transactionnumber', 'id', 'reference', 'ref']
const DATE_ALIASES = ['datetime', 'transactiondate', 'timestamp', 'date', 'createdat', 'time']
const AMOUNT_ALIASES = ['amount', 'transactionamount', 'amt', 'value', 'total', 'price']

/**
 * Reads a .csv or .xlsx file and turns it into transactions ready for scoring.
 * Throws a DatasetError with a user-friendly message when the file can't be used.
 */
export async function parseDatasetFile(file: File, options: ParseOptions = {}): Promise<ParsedDataset> {
  const { maxFileSizeMb = 25, maxRows = 300_000 } = options

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!(SUPPORTED_EXTENSIONS as readonly string[]).includes(extension)) {
    throw new DatasetError('Unsupported file type. Upload a .csv or .xlsx file.')
  }
  if (file.size === 0) throw new DatasetError('That file is empty.')
  if (file.size > maxFileSizeMb * 1024 * 1024) {
    throw new DatasetError(`That file is larger than ${maxFileSizeMb} MB. Upload a smaller file.`)
  }

  let table: Table
  try {
    table = extension === 'csv' ? await readCsv(file) : await readXlsx(file)
  } catch (error) {
    if (error instanceof DatasetError) throw error
    throw new DatasetError("We couldn't read that file. Check that it isn't corrupted and try again.")
  }

  if (table.rows.length === 0) throw new DatasetError('No data rows found in that file.')
  if (table.rows.length > maxRows) {
    throw new DatasetError(`That dataset has more than ${maxRows.toLocaleString('en-US')} rows. Split it and upload in parts.`)
  }

  const { transactions, skipped } = toTransactions(table)
  const warnings: string[] = []
  if (skipped > 0) {
    warnings.push(`${skipped.toLocaleString('en-US')} row${skipped === 1 ? '' : 's'} without a valid amount ${skipped === 1 ? 'was' : 'were'} skipped.`)
  }

  return { fileName: file.name, transactions, warnings }
}

// ---------- Readers ----------

async function readCsv(file: File): Promise<Table> {
  const Papa = (await import('papaparse')).default
  return new Promise<Table>((resolve, reject) => {
    Papa.parse<Row>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
      complete: (results) => resolve({ headers: results.meta.fields ?? [], rows: results.data }),
      error: (error) => reject(error),
    })
  })
}

async function readXlsx(file: File): Promise<Table> {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await file.arrayBuffer())

  const sheet = workbook.worksheets[0]
  if (!sheet) throw new DatasetError('No worksheet found in that file.')

  const headers: string[] = []
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, column) => {
    headers[column - 1] = cellToString(cell.value).trim()
  })

  const rows: Row[] = []
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return
    const record: Row = {}
    headers.forEach((header, index) => {
      if (header) record[header] = cellToString(row.getCell(index + 1).value)
    })
    rows.push(record)
  })

  return { headers: headers.filter(Boolean), rows }
}

// ---------- Mapping ----------

// In dataset.ts -> replace toTransactions with this:
function toTransactions({ headers, rows }: Table): { transactions: RawTransaction[]; skipped: number } {
  const idColumn = findColumn(headers, ID_ALIASES)
  const dateColumn = findColumn(headers, DATE_ALIASES)
  const amountColumn = findColumn(headers, AMOUNT_ALIASES)

  if (!amountColumn) {
    const found = headers.slice(0, 6).join(', ')
    throw new DatasetError(`We couldn't find an amount column. Add a column named "Amount" and try again.${found ? ` Columns found: ${found}.` : ''}`)
  }

  // Map V1..V28 headers case-insensitively
  const vColumnMap = Array.from({ length: 28 }, (_, i) => {
    const target = `v${i + 1}`
    return [`V${i + 1}`, findColumn(headers, [target])] as const
  })

  const transactions: RawTransaction[] = []
  let skipped = 0

  rows.forEach((row, index) => {
    const amount = parseAmount(row[amountColumn])
    if (amount === null) {
      skipped++
      return
    }

    const vFields: Record<string, number> = {}
    for (const [key, colName] of vColumnMap) {
      vFields[key] = colName ? Number(row[colName] ?? 0) || 0 : 0
    }

    transactions.push({
      ...vFields,
      id: (idColumn && row[idColumn]?.trim()) || `TXN-${String(index + 1).padStart(6, '0')}`,
      date: (dateColumn && row[dateColumn]?.trim()) || '—',
      amount,
    })
  })

  if (transactions.length === 0) {
    throw new DatasetError('None of the rows had a valid amount. Check the Amount column and try again.')
  }
  return { transactions, skipped }
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function findColumn(headers: string[], aliases: string[]): string | undefined {
  const byNormalized = new Map(headers.map((header) => [normalizeHeader(header), header]))
  for (const alias of aliases) {
    const match = byNormalized.get(alias)
    if (match) return match
  }
  return undefined
}

function parseAmount(value: string | undefined): number | null {
  if (!value) return null
  const cleaned = value.replace(/[^0-9.\-]/g, '')
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null
  const amount = Number(cleaned)
  return Number.isFinite(amount) ? amount : null
}

function cellToString(value: unknown): string {
  if (value == null) return ''
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().replace('T', ' ').slice(0, 19)
  }
  if (typeof value === 'object') {
    const cell = value as { richText?: { text: string }[]; result?: unknown; text?: unknown }
    if (cell.richText) return cell.richText.map((part) => part.text).join('')
    if ('result' in cell) return cellToString(cell.result)
    if (cell.text != null) return String(cell.text)
    return ''
  }
  return String(value)
}