import type { AnalysisSummary, DashboardStat, Transaction } from './types'

/** Shown until the first dataset is uploaded. */
export const SAMPLE_TRANSACTIONS: Transaction[] = [
  { id: 'TXN-8X92-AL41', date: '2026-11-05 14:22:01', amount: 1250.0, confidence: 98, isFraud: true },
  { id: 'TXN-3P11-ZM99', date: '2026-11-05 14:18:44', amount: 45.2, confidence: 99, isFraud: false },
  { id: 'TXN-7L88-QW22', date: '2026-11-05 14:15:12', amount: 399.99, confidence: 95, isFraud: false },
  { id: 'TXN-9M44-JK10', date: '2026-11-05 13:58:30', amount: 8900.5, confidence: 91, isFraud: true },
  { id: 'TXN-2B33-TY77', date: '2026-11-05 13:42:19', amount: 12.99, confidence: 99, isFraud: false },
  { id: 'TXN-5V66-XC44', date: '2026-11-05 13:30:05', amount: 450.0, confidence: 88, isFraud: false },
]

export const SAMPLE_SUMMARY: AnalysisSummary = {
  fileName: 'Sample data',
  analyzedAt: '',
  detector: 'Sample',
  total: 24592,
  fraudCount: 143,
  genuineCount: 24449,
  fraudRate: (143 / 24592) * 100,
  totalAmount: 0,
  flaggedAmount: 0,
}

export const SAMPLE_STATS: DashboardStat[] = [
  { label: 'Total analyzed', value: '24,592', trend: 12.5 },
  { label: 'Flagged fraudulent', value: '143', trend: -4.2, invert: true },
  { label: 'Fraud rate', value: '0.58%', trend: -3.4, invert: true },
]