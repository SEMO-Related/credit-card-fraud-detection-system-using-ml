import type { AnalysisSummary, DashboardStat, Transaction } from './types'

export const formatNumber = (value: number): string => value.toLocaleString('en-US')

const round1 = (value: number): number => Math.round(value * 10) / 10
const round2 = (value: number): number => Math.round(value * 100) / 100

/** Rolls scored transactions up into the numbers the dashboard and report need. */
export function buildSummary(
  transactions: Transaction[],
  meta: { fileName: string; detector: string },
): AnalysisSummary {
  let fraudCount = 0
  let totalAmount = 0
  let flaggedAmount = 0

  for (const tx of transactions) {
    totalAmount += tx.amount
    if (tx.isFraud) {
      fraudCount++
      flaggedAmount += tx.amount
    }
  }

  const total = transactions.length
  return {
    fileName: meta.fileName,
    analyzedAt: new Date().toISOString(),
    detector: meta.detector,
    total,
    fraudCount,
    genuineCount: total - fraudCount,
    fraudRate: total > 0 ? (fraudCount / total) * 100 : 0,
    totalAmount,
    flaggedAmount,
  }
}

/** Percentages for the doughnut chart; always sum to 100. */
export function getRiskDistribution(summary: AnalysisSummary): { genuine: number; fraud: number } {
  const fraud = round2(summary.fraudRate)
  return { genuine: round2(100 - fraud), fraud }
}

function percentChange(current: number, previous: number): number | null {
  return previous === 0 ? null : round1(((current - previous) / previous) * 100)
}

/** KPI cards. Trends compare against the previous analysis, if there was one. */
export function buildStats(current: AnalysisSummary, previous: AnalysisSummary | null): DashboardStat[] {
  return [
    {
      label: 'Total analyzed',
      value: formatNumber(current.total),
      trend: previous ? percentChange(current.total, previous.total) : null,
    },
    {
      label: 'Flagged fraudulent',
      value: formatNumber(current.fraudCount),
      trend: previous ? percentChange(current.fraudCount, previous.fraudCount) : null,
      invert: true,
    },
    {
      label: 'Fraud rate',
      value: `${current.fraudRate.toFixed(2)}%`,
      trend: previous ? percentChange(current.fraudRate, previous.fraudRate) : null,
      invert: true,
    },
  ]
}

/** Rows for the table: flagged cases first (most confident first), then the rest in file order. */
export function pickVisibleTransactions(transactions: Transaction[], limit = 50): Transaction[] {
  const flagged = transactions
    .filter((tx) => tx.isFraud)
    .sort((a, b) => b.confidence - a.confidence || b.amount - a.amount)
    .slice(0, limit)

  if (flagged.length >= limit) return flagged

  const rest: Transaction[] = []
  for (const tx of transactions) {
    if (rest.length >= limit - flagged.length) break
    if (!tx.isFraud) rest.push(tx)
  }
  return [...flagged, ...rest]
}