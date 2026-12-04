import type { FraudModelType, RawTransaction, Transaction } from './types'

export interface DetectOptions {
  /** 'mock' picks random fraud cases; 'api' calls your server. Default: 'mock'. */
  mode?: 'mock' | 'api'
  /** api mode: your fraud-detection endpoint. */
  endpoint?: string
  /** mock mode: lower bound of the fraud share, as a fraction. Default 0.002 (0.2%). */
  minFraudRate?: number
  /** mock mode: the fraud share always stays strictly below this fraction. Default 0.02 (2%). */
  maxFraudRate?: number
  /** mock mode: simulated network delay. Default 900 ms. */
  latencyMs?: number
  /** Injectable random source (useful for tests). */
  random?: () => number
}

export interface DetectionOutput {
  transactions: Transaction[]
  /** Name of whatever produced the verdicts; shown in the exported report. */
  detector: string
}

export interface DetectOptions {
  mode?: 'mock' | 'api'
  endpoint?: string
  modelType?: FraudModelType
  minFraudRate?: number
  maxFraudRate?: number
  latencyMs?: number
  random?: () => number
}

/**
 * Scores every transaction. This is the one function to change when the
 * server model is ready: call it with { mode: 'api' } (or make 'api' the default).
 */
export async function detectFraud(rows: RawTransaction[], options: DetectOptions = {}): Promise<DetectionOutput> {
  return options.mode === 'api' ? detectViaApi(rows, options) : detectMock(rows, options)
}

// ---------- Mock detector ----------

async function detectMock(rows: RawTransaction[], options: DetectOptions): Promise<DetectionOutput> {
  const { minFraudRate = 0.002, maxFraudRate = 0.02, latencyMs = 900, random = Math.random } = options
  const total = rows.length

  // Largest whole number of cases that is still strictly below maxFraudRate.
  const maxCount = Math.ceil(total * maxFraudRate - 1e-9) - 1
  const minCount = Math.min(Math.max(1, Math.floor(total * minFraudRate)), maxCount)
  const fraudCount = maxCount < 1 ? 0 : minCount + Math.floor(random() * (maxCount - minCount + 1))

  const fraudIndexes = new Set<number>()
  while (fraudIndexes.size < fraudCount) fraudIndexes.add(Math.floor(random() * total))

  await new Promise((resolve) => setTimeout(resolve, latencyMs))

  const transactions = rows.map<Transaction>((row, index) => {
    const isFraud = fraudIndexes.has(index)
    const confidence = isFraud ? 80 + Math.floor(random() * 20) : 85 + Math.floor(random() * 15)
    return { ...row, isFraud, confidence }
  })

  return { transactions, detector: 'Simulated detector' }
}

// ---------- Real model ----------

const V_COLS = Array.from({ length: 28 }, (_, i) => `V${i + 1}`)

function extractFeatureVector(row: RawTransaction): number[] {
  // 1. Use pre-assembled feature vector if present (29 features: [V1..V28, Amount])
  if (Array.isArray(row.features)) {
    if (row.features.length === 29) return row.features.map(Number)
    if (row.features.length === 30) return row.features.slice(1).map(Number)
  }

  // 2. Otherwise assemble [V1..V28, Amount] directly from parsed CSV row
  const amount = Number(row.amount ?? row.Amount ?? 0)
  const vFeatures = V_COLS.map((col) => Number(row[col] ?? 0))

  return [...vFeatures, amount]
}

async function detectViaApi(rows: RawTransaction[], options: DetectOptions): Promise<DetectionOutput> {
  const { endpoint = '/api/predict', modelType = 'rf_gan' } = options

  const featureMatrix = rows.map((row) => extractFeatureVector(row))

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transactions: featureMatrix,
      model_type: modelType,
    }),
  })
  if (!response.ok) throw new Error(`Detection request failed (${response.status})`)

  const data = (await response.json()) as {
    predictions?: { isFraud: boolean; confidence: number }[]
  }
  if (!Array.isArray(data.predictions) || data.predictions.length !== rows.length) {
    throw new Error('Detection response did not match the request.')
  }

  const transactions = rows.map<Transaction>((row, index) => {
    const prediction = data.predictions![index]!
    return {
      ...row,
      isFraud: Boolean(prediction.isFraud),
      confidence: Math.round(Math.min(100, Math.max(0, prediction.confidence))),
    }
  })

  const detector = modelType === 'dqn' ? 'DQN Fraud Agent' : 'GAN + Random Forest'
  return { transactions, detector }
}