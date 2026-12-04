/** A transaction as read from the uploaded dataset. */
export interface RawTransaction {
  id: string
  date: string
  amount: number
  /** Seconds elapsed since first transaction (from CSV `Time` column) */
  time?: number
  /** PCA features V1..V28 (or full 30-element vector [Time, V1..V28, Amount]) */
  features?: number[]
  [key: string]: unknown // Allows V1..V28 columns directly from parsed CSV rows
}

/** A transaction after the model has scored it. */
export interface Transaction extends RawTransaction {
  isFraud: boolean
  /** The model's confidence in its own verdict, 0–100. */
  confidence: number
}

export interface ParsedDataset {
  fileName: string
  transactions: RawTransaction[]
  /** Non-fatal issues worth showing the user (e.g. skipped rows). */
  warnings: string[]
}

export interface AnalysisSummary {
  fileName: string
  /** ISO timestamp. */
  analyzedAt: string
  detector: string
  total: number
  fraudCount: number
  genuineCount: number
  /** Percentage, 0–100. */
  fraudRate: number
  totalAmount: number
  flaggedAmount: number
}

export interface AnalysisResult {
  transactions: Transaction[]
  summary: AnalysisSummary
}

export interface DashboardStat {
  label: string
  value: string
  /** Percentage change vs. the previous analysis, or null when there is nothing to compare to. */
  trend: number | null
  /** When true, a falling number is good news (e.g. fewer fraud cases). */
  invert?: boolean
}

export interface Banner {
  kind: 'error' | 'warning'
  text: string
}

export type FraudModelType = 'rf_gan' | 'dqn'