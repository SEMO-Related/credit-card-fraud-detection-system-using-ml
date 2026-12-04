import { computed, ref, shallowRef } from 'vue'
import {
  DatasetError,
  SAMPLE_STATS,
  SAMPLE_SUMMARY,
  SAMPLE_TRANSACTIONS,
  buildStats,
  buildSummary,
  detectFraud,
  exportReportToExcel,
  formatNumber,
  getRiskDistribution,
  parseDatasetFile,
  pickVisibleTransactions,
} from '~/utils/fraud'
import type { AnalysisResult, AnalysisSummary, Banner, FraudModelType, ParsedDataset } from '~/utils/fraud'

const VISIBLE_ROWS = 50

export const CHART_LABELS = ['Genuine', 'Fraudulent']
export const CHART_COLORS = ['#34d399', '#fb7185']

export const MODEL_OPTIONS: { value: FraudModelType; label: string; badge: string }[] = [
  { value: 'rf_gan', label: 'GAN + Random Forest', badge: 'F1 0.84' },
  { value: 'dqn', label: 'DQN Agent', badge: 'RL Margin 10' },
]

/**
 * Holds the dashboard state and wires upload -> detection -> UI, plus export.
 * Until a dataset is uploaded the dashboard shows labelled sample data.
 */
export function useFraudAnalysis() {
  // shallowRef: datasets can have 100k+ rows, no need for deep reactivity.
  const result = shallowRef<AnalysisResult | null>(null)
  const previousSummary = shallowRef<AnalysisSummary | null>(null)

  const selectedModel = ref<FraudModelType>('rf_gan')
  const lastParsed = shallowRef<ParsedDataset | null>(null)

  const isAnalyzing = ref(false)
  const isExporting = ref(false)
  const banner = ref<Banner | null>(null)

  const hasResult = computed(() => result.value !== null)
  const summary = computed(() => result.value?.summary ?? SAMPLE_SUMMARY)

  const stats = computed(() =>
    result.value ? buildStats(result.value.summary, previousSummary.value) : SAMPLE_STATS,
  )

  const visibleTransactions = computed(() =>
    result.value ? pickVisibleTransactions(result.value.transactions, VISIBLE_ROWS) : SAMPLE_TRANSACTIONS,
  )

  const chartValues = computed(() => {
    const { genuine, fraud } = getRiskDistribution(summary.value)
    return [genuine, fraud]
  })
  const genuineShare = computed(() => chartValues.value[0])

  const tableCaption = computed(() => {
    if (!result.value) return 'Sample data. Upload a dataset to analyze your own.'
    const shown = visibleTransactions.value.length
    return `${result.value.summary.fileName} (${result.value.summary.detector}) · showing ${formatNumber(shown)} of ${formatNumber(result.value.summary.total)}, flagged first`
  })

  async function exportReport(): Promise<void> {
    if (!result.value) return
    isExporting.value = true
    try {
      await exportReportToExcel(result.value)
    } catch (error) {
      console.error(error)
      banner.value = { kind: 'error', text: "We couldn't create the report. Try again." }
    } finally {
      isExporting.value = false
    }
  }

  async function runAnalysis(parsed: ParsedDataset): Promise<void> {
    banner.value = null
    isAnalyzing.value = true
    try {
      const { transactions, detector } = await detectFraud(parsed.transactions, {
        mode: 'api',
        modelType: selectedModel.value,
      })

      previousSummary.value = result.value?.summary ?? null
      result.value = { transactions, summary: buildSummary(transactions, { fileName: parsed.fileName, detector }) }

      if (parsed.warnings.length > 0) banner.value = { kind: 'warning', text: parsed.warnings.join(' ') }
    } catch (error) {
      console.error(error)
      banner.value = {
        kind: 'error',
        text: error instanceof DatasetError ? error.message : 'Something went wrong while analyzing the file. Try again.',
      }
    } finally {
      isAnalyzing.value = false
    }
  }

  async function uploadDataset(file: File): Promise<void> {
    banner.value = null
    isAnalyzing.value = true
    try {
      const parsed = await parseDatasetFile(file)
      lastParsed.value = parsed
      await runAnalysis(parsed)
    } catch (error) {
      console.error(error)
      isAnalyzing.value = false
      banner.value = {
        kind: 'error',
        text: error instanceof DatasetError ? error.message : 'Something went wrong while analyzing the file. Try again.',
      }
    }
  }

  async function setModel(model: FraudModelType): Promise<void> {
    if (selectedModel.value === model || isAnalyzing.value) return
    selectedModel.value = model
    if (lastParsed.value) {
      await runAnalysis(lastParsed.value)
    }
  }

  const dismissBanner = () => {
    banner.value = null
  }

  return {
    stats,
    visibleTransactions,
    tableCaption,
    chartLabels: CHART_LABELS,
    chartColors: CHART_COLORS,
    chartValues,
    genuineShare,
    isAnalyzing,
    isExporting,
    hasResult,
    banner,
    selectedModel,
    modelOptions: MODEL_OPTIONS,
    setModel,
    uploadDataset,
    exportReport,
    dismissBanner,
  }
}