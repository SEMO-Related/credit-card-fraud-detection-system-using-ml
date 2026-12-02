import type { Workbook, Worksheet, Font } from 'exceljs'
import type { AnalysisResult, Transaction } from './types'

export interface ReportOptions {
  /** Cap for the "All transactions" sheet. Flagged cases are never capped. Default 100,000. */
  maxTransactionRows?: number
}

const BRAND = 'FF4F46E5'
const HEADER_TEXT = 'FFFFFFFF'
const FRAUD_FONT: Partial<Font> = { bold: true, color: { argb: 'FFE11D48' } }
const GENUINE_FONT: Partial<Font> = { color: { argb: 'FF059669' } }
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/**
 * Builds an Excel workbook (Summary, Flagged, All transactions) and downloads it.
 * Excel suits this report because analysts will want to sort, filter and
 * pivot the transaction rows, which a PDF can't do.
 */
export async function exportReportToExcel(result: AnalysisResult, options: ReportOptions = {}): Promise<void> {
  const { maxTransactionRows = 100_000 } = options
  const ExcelJS = (await import('exceljs')).default

  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'FraudLens Engine'
  workbook.created = new Date()

  const flagged = result.transactions
    .filter((tx) => tx.isFraud)
    .sort((a, b) => b.confidence - a.confidence || b.amount - a.amount)
  const truncated = result.transactions.length > maxTransactionRows

  addSummarySheet(workbook, result, truncated ? maxTransactionRows : null)
  addTransactionSheet(workbook, 'Flagged', flagged)
  addTransactionSheet(workbook, 'All transactions', truncated ? result.transactions.slice(0, maxTransactionRows) : result.transactions)

  const buffer = await workbook.xlsx.writeBuffer()
  downloadFile(buffer as ArrayBuffer, buildFileName(result.summary.fileName))
}

// ---------- Sheets ----------

function addSummarySheet(workbook: Workbook, { summary }: AnalysisResult, truncatedAt: number | null): void {
  const sheet = workbook.addWorksheet('Summary', { views: [{ showGridLines: false }] })
  sheet.columns = [{ width: 30 }, { width: 34 }]

  sheet.mergeCells('A1:B1')
  sheet.getCell('A1').value = 'FraudLens report'
  sheet.getCell('A1').font = { size: 18, bold: true }
  sheet.getRow(1).height = 30

  sheet.addRow(['Source file', summary.fileName])
  sheet.addRow(['Analyzed at', new Date(summary.analyzedAt).toLocaleString('en-US')])
  sheet.addRow(['Detector', summary.detector])
  sheet.addRow([])

  const headerRow = sheet.addRow(['Metric', 'Value'])
  styleHeader(headerRow)

  const flaggedShare = summary.totalAmount > 0 ? summary.flaggedAmount / summary.totalAmount : 0
  const metrics: [string, number, string][] = [
    ['Total analyzed', summary.total, '#,##0'],
    ['Flagged fraudulent', summary.fraudCount, '#,##0'],
    ['Genuine', summary.genuineCount, '#,##0'],
    ['Fraud rate', summary.fraudRate / 100, '0.00%'],
    ['Total value', summary.totalAmount, '$#,##0.00'],
    ['Flagged value', summary.flaggedAmount, '$#,##0.00'],
    ['Flagged share of value', flaggedShare, '0.00%'],
  ]
  for (const [label, value, format] of metrics) {
    const row = sheet.addRow([label, value])
    row.getCell(2).numFmt = format
    row.getCell(2).alignment = { horizontal: 'left' }
  }

  if (truncatedAt !== null) {
    sheet.addRow([])
    const note = sheet.addRow([`The "All transactions" sheet shows the first ${truncatedAt.toLocaleString('en-US')} rows. All flagged cases are on the "Flagged" sheet.`])
    note.getCell(1).font = { italic: true, color: { argb: 'FF6B7280' } }
  }
}

function addTransactionSheet(workbook: Workbook, name: string, rows: Transaction[]): void {
  const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = [
    { header: 'Transaction ID', width: 22 },
    { header: 'Date & time', width: 22 },
    { header: 'Amount', width: 16 },
    { header: 'ML confidence', width: 16 },
    { header: 'Status', width: 18 },
  ]
  styleHeader(sheet.getRow(1))

  sheet.addRows(rows.map((tx) => [tx.id, tx.date, tx.amount, tx.confidence, tx.isFraud ? 'Fraud detected' : 'Genuine']))
  sheet.getColumn(3).numFmt = '$#,##0.00'
  sheet.getColumn(4).numFmt = '0"%"'

  rows.forEach((tx, index) => {
    sheet.getCell(index + 2, 5).font = tx.isFraud ? FRAUD_FONT : GENUINE_FONT
  })

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(rows.length + 1, 1), column: 5 } }
}

function styleHeader(row: ReturnType<Worksheet['getRow']>): void {
  row.height = 22
  row.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } }
    cell.font = { bold: true, color: { argb: HEADER_TEXT } }
    cell.alignment = { vertical: 'middle' }
  })
}

// ---------- Download ----------

function buildFileName(sourceFileName: string): string {
  const base = sourceFileName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const date = new Date().toISOString().slice(0, 10)
  return `fraudlens-report_${base || 'dataset'}_${date}.xlsx`
}

function downloadFile(data: ArrayBuffer, fileName: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: XLSX_MIME }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}