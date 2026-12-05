<template>
  <div
    ref="rootRef"
    class="relative isolate min-h-screen overflow-x-hidden text-slate-200 font-sans selection:bg-violet-400/30"
  >
    <!-- Ambient gradient backdrop (what the glass refracts) -->
    <div
      class="pointer-events-none fixed inset-0 -z-10 bg-[#070914]"
      aria-hidden="true"
    >
      <div
        class="absolute -top-40 -left-32 h-[34rem] w-[34rem] rounded-full bg-indigo-500/30 blur-[120px]"
      ></div>
      <div
        class="absolute top-1/4 -right-40 h-[36rem] w-[36rem] rounded-full bg-fuchsia-500/20 blur-[130px]"
      ></div>
      <div
        class="absolute -bottom-48 left-1/4 h-[32rem] w-[32rem] rounded-full bg-cyan-400/15 blur-[130px]"
      ></div>
      <div
        class="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,#070914_85%)]"
      ></div>
    </div>

    <div class="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
      <!-- Header -->
      <header
        data-anim="header"
        class="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between md:mb-10"
      >
        <div class="flex items-center gap-4">
          <div
            class="logo-mark grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
          >
            <svg
              class="h-6 w-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="6" stroke-width="1.8" />
              <path
                stroke-linecap="round"
                stroke-width="1.8"
                d="M20 20l-4.2-4.2"
              />
              <path stroke-linecap="round" stroke-width="1.8" d="M8.5 11h5" />
            </svg>
          </div>
          <div>
            <div class="flex items-center gap-3">
              <h1
                class="text-2xl font-semibold tracking-tight text-white sm:text-3xl"
              >
                FraudLens Engine
              </h1>
            </div>
            <p class="mt-0.5 text-sm text-slate-400">
              Real-time ML transaction monitoring
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3 sm:w-auto">
          <!-- Model segmented toggle -->
          <div
            role="group"
            aria-label="Select ML model"
            class="glass flex rounded-xl p-1"
          >
            <button
              v-for="opt in modelOptions"
              :key="opt.value"
              type="button"
              :disabled="isAnalyzing"
              :aria-pressed="selectedModel === opt.value"
              class="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all"
              :class="
                selectedModel === opt.value
                  ? 'bg-white/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'text-slate-400 hover:text-slate-200'
              "
              @click="setModel(opt.value)"
            >
              <span>{{ opt.label }}</span>
              <span
                class="hidden rounded-md px-1.5 py-0.5 text-[10px] sm:inline-block"
                :class="
                  selectedModel === opt.value
                    ? 'bg-violet-400/20 text-violet-200 ring-1 ring-inset ring-violet-400/30'
                    : 'bg-white/5 text-slate-400'
                "
              >
                {{ opt.badge }}
              </span>
            </button>
          </div>

          <button
            type="button"
            class="btn-glass flex-1 rounded-xl px-5 py-2.5 text-sm font-medium text-slate-100 sm:flex-none"
            :disabled="!hasResult || isExporting"
            :title="
              hasResult ? undefined : 'Upload a dataset to export a report'
            "
            @click="exportReport"
          >
            {{ isExporting ? "Exporting…" : "Export report" }}
          </button>

          <input
            ref="fileInputRef"
            type="file"
            accept=".csv,.xlsx"
            class="hidden"
            @change="onFileSelected"
          />
          <button
            type="button"
            class="btn-primary flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-white sm:flex-none"
            :disabled="isAnalyzing"
            @click="fileInputRef?.click()"
          >
            <!-- existing upload button icon & label -->
            {{ isAnalyzing ? "Analyzing…" : "Upload dataset" }}
          </button>
        </div>
      </header>

      <!-- Upload / export feedback -->
      <div
        v-if="banner"
        :role="banner.kind === 'error' ? 'alert' : 'status'"
        class="glass mb-6 flex items-start justify-between gap-4 rounded-2xl px-5 py-4 text-sm ring-1 ring-inset"
        :class="
          banner.kind === 'error'
            ? 'text-rose-200 ring-rose-400/30'
            : 'text-amber-200 ring-amber-400/30'
        "
      >
        <p>{{ banner.text }}</p>
        <button
          type="button"
          class="shrink-0 text-xs font-medium text-slate-300 transition-colors hover:text-white"
          @click="dismissBanner"
        >
          Dismiss
        </button>
      </div>

      <!-- KPI cards -->
      <section
        class="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3 md:mb-8 md:gap-6"
        aria-label="Key metrics"
      >
        <article
          v-for="stat in stats"
          :key="stat.label"
          data-anim="kpi"
          class="glass rounded-3xl p-6"
        >
          <h3 class="text-sm font-medium text-slate-400">{{ stat.label }}</h3>
          <div class="mt-3 flex items-end justify-between gap-3">
            <span
              class="text-4xl font-semibold tracking-tight text-white tabular-nums"
            >
              {{ stat.value }}
            </span>
            <span
              v-if="stat.trend !== null"
              class="mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums"
              :class="
                isPositive(stat)
                  ? 'bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/20'
                  : 'bg-rose-400/10 text-rose-300 ring-1 ring-inset ring-rose-400/20'
              "
            >
              <svg
                class="h-3 w-3"
                :class="stat.trend < 0 ? 'rotate-180' : ''"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2.5"
                  d="M5 15l7-7 7 7"
                />
              </svg>
              {{ Math.abs(stat.trend) }}%
              <span class="sr-only">
                {{ stat.trend > 0 ? "increase" : "decrease" }}
              </span>
            </span>
          </div>
        </article>
      </section>

      <!-- Main grid -->
      <div
        class="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-3 lg:items-start"
      >
        <!-- Chart -->
        <section
          data-anim="panel"
          class="glass flex flex-col rounded-3xl p-6 lg:col-span-1"
          aria-label="Risk distribution"
        >
          <h2 class="text-lg font-semibold text-white">Risk distribution</h2>
          <p class="mt-1 text-sm text-slate-400">
            Share of analyzed transactions
          </p>

          <div class="flex flex-grow items-center justify-center py-8">
            <div class="relative w-full max-w-[260px]">
              <Doughnut :data="chartData" :options="chartOptions" />
              <div
                class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
              >
                <span
                  class="text-3xl font-semibold tracking-tight text-white tabular-nums"
                >
                  {{ genuineShare }}%
                </span>
                <span class="text-xs text-slate-400">Genuine</span>
              </div>
            </div>
          </div>

          <ul class="grid grid-cols-2 gap-3">
            <li
              v-for="(label, i) in chartLabels"
              :key="label"
              class="rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-inset ring-white/5"
            >
              <div class="flex items-center gap-2 text-xs text-slate-400">
                <span
                  class="h-2 w-2 rounded-full"
                  :style="{ backgroundColor: chartColors[i] }"
                ></span>
                {{ label }}
              </div>
              <div class="mt-1 text-lg font-semibold text-white tabular-nums">
                {{ chartValues[i] }}%
              </div>
            </li>
          </ul>
        </section>

        <!-- Table -->
        <section
          data-anim="panel"
          class="glass flex flex-col overflow-hidden rounded-3xl lg:col-span-2"
          aria-label="Transactions"
        >
          <div class="flex items-center justify-between p-6 pb-4">
            <div>
              <h2 class="text-lg font-semibold text-white">Transactions</h2>
              <p class="mt-1 text-sm text-slate-400">{{ tableCaption }}</p>
            </div>
          </div>

          <div
            class="table-scroll overflow-auto"
            :class="{ 'max-h-[30.75rem]': visibleTransactions.length > 8 }"
          >
            <table class="w-full whitespace-nowrap text-left text-sm">
              <thead class="sticky top-0 z-10 bg-[#10132a]/90 backdrop-blur-md">
                <tr class="text-xs text-slate-400">
                  <th scope="col" class="px-6 py-3 font-medium">
                    Transaction ID
                  </th>
                  <th
                    scope="col"
                    class="hidden px-6 py-3 font-medium md:table-cell"
                  >
                    Date &amp; time
                  </th>
                  <th scope="col" class="px-6 py-3 font-medium">Amount</th>
                  <th
                    scope="col"
                    class="hidden px-6 py-3 font-medium sm:table-cell"
                  >
                    ML confidence
                  </th>
                  <th scope="col" class="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(tx, index) in visibleTransactions"
                  :key="`${tx.id}-${index}`"
                  data-anim="row"
                  class="border-t border-white/[0.06] transition-colors hover:bg-white/[0.04]"
                >
                  <td class="px-6 py-4 font-mono text-[13px] text-slate-300">
                    {{ tx.id }}
                  </td>
                  <td class="hidden px-6 py-4 text-slate-400 md:table-cell">
                    {{ tx.date }}
                  </td>
                  <td class="px-6 py-4 font-medium text-white tabular-nums">
                    ${{ tx.amount.toFixed(2) }}
                  </td>
                  <td class="hidden px-6 py-4 sm:table-cell">
                    <div class="flex items-center gap-3">
                      <div
                        class="h-1.5 w-20 overflow-hidden rounded-full bg-white/10"
                      >
                        <div
                          class="h-full rounded-full"
                          :class="
                            tx.isFraud
                              ? 'bg-gradient-to-r from-rose-500 to-orange-400'
                              : 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                          "
                          :style="{ width: `${tx.confidence}%` }"
                        ></div>
                      </div>
                      <span class="text-xs text-slate-400 tabular-nums">
                        {{ tx.confidence }}%
                      </span>
                    </div>
                  </td>
                  <td class="px-6 py-4">
                    <span
                      v-if="tx.isFraud"
                      class="inline-flex items-center gap-1.5 rounded-full bg-rose-400/10 px-2.5 py-1 text-xs font-medium text-rose-300 ring-1 ring-inset ring-rose-400/25 shadow-[0_0_18px_-4px_rgba(244,63,94,0.5)]"
                    >
                      <span class="h-1.5 w-1.5 rounded-full bg-rose-400"></span>
                      Fraud detected
                    </span>
                    <span
                      v-else
                      class="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-medium text-emerald-300 ring-1 ring-inset ring-emerald-400/20"
                    >
                      <span
                        class="h-1.5 w-1.5 rounded-full bg-emerald-400"
                      ></span>
                      Genuine
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import gsap from "gsap";
import { Doughnut } from "vue-chartjs";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import type { ChartData, ChartOptions } from "chart.js";
import type { DashboardStat } from "~/utils/fraud";
import { useFraudAnalysis } from "./composables/useFraudAnalysis";

useSeoMeta({
  title: "FraudLens Engine",
  description:
    "Credit card fraud detection system using machine learning. Analyze transaction datasets and visualize risk distribution.",
});

ChartJS.register(ArcElement, Tooltip, Legend);

const {
  stats,
  visibleTransactions,
  tableCaption,
  chartLabels,
  chartColors,
  chartValues,
  genuineShare,
  isAnalyzing,
  isExporting,
  hasResult,
  banner,
  uploadDataset,
  exportReport,
  dismissBanner,
  setModel,
  selectedModel,
  modelOptions,
} = useFraudAnalysis();

const rootRef = ref<HTMLElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
let ctx: gsap.Context | null = null;

const isPositive = (stat: DashboardStat): boolean => {
  if (stat.trend === null) return true;
  return stat.invert ? stat.trend < 0 : stat.trend > 0;
};

async function onFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = ""; // lets the same file be chosen again
  if (file) await uploadDataset(file);
}

// Chart configuration (data updates automatically when a dataset is analyzed)
const chartData = computed<ChartData<"doughnut">>(() => ({
  labels: chartLabels,
  datasets: [
    {
      data: chartValues.value,
      backgroundColor: chartColors,
      borderWidth: 0,
      borderRadius: 10,
      spacing: 4,
      hoverOffset: 6,
    },
  ],
}));

const chartOptions: ChartOptions<"doughnut"> = {
  responsive: true,
  maintainAspectRatio: true,
  cutout: "78%",
  plugins: {
    legend: { display: false }, // custom legend rendered in the template
    tooltip: {
      backgroundColor: "rgba(15, 18, 38, 0.85)",
      titleColor: "#F8FAFC",
      bodyColor: "#CBD5E1",
      borderColor: "rgba(255, 255, 255, 0.12)",
      borderWidth: 1,
      padding: 12,
      cornerRadius: 12,
      displayColors: true,
      boxPadding: 4,
      callbacks: {
        label: (item) => ` ${item.label}: ${item.parsed}%`,
      },
    },
  },
};

// One orchestrated entrance, skipped for reduced-motion users
onMounted(() => {
  if (!rootRef.value) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  ctx = gsap.context(() => {
    gsap
      .timeline({ defaults: { ease: "power3.out" } })
      .from('[data-anim="header"]', { opacity: 0, y: -12, duration: 0.7 })
      .from(
        '[data-anim="kpi"]',
        { opacity: 0, y: 16, duration: 0.6, stagger: 0.08 },
        "-=0.4",
      )
      .from(
        '[data-anim="panel"]',
        { opacity: 0, y: 20, duration: 0.7, stagger: 0.12 },
        "-=0.35",
      )
      .from(
        '[data-anim="row"]',
        { opacity: 0, x: -8, duration: 0.4, stagger: 0.05 },
        "-=0.4",
      );
  }, rootRef.value);
});

onBeforeUnmount(() => ctx?.revert());
</script>

<style>
@import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap");

body {
  background-color: #070914;
  font-family:
    "Plus Jakarta Sans",
    ui-sans-serif,
    system-ui,
    -apple-system,
    "Segoe UI",
    sans-serif;
  -webkit-font-smoothing: antialiased;
}
</style>

<style scoped>
/* Liquid glass surface: translucent fill, blur + saturation, specular top edge */
.glass {
  position: relative;
  background: linear-gradient(
    145deg,
    rgba(255, 255, 255, 0.09) 0%,
    rgba(255, 255, 255, 0.03) 60%,
    rgba(255, 255, 255, 0.05) 100%
  );
  border: 1px solid rgba(255, 255, 255, 0.09);
  -webkit-backdrop-filter: blur(24px) saturate(170%);
  backdrop-filter: blur(24px) saturate(170%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    inset 0 -1px 0 rgba(255, 255, 255, 0.03),
    0 24px 48px -24px rgba(0, 0, 0, 0.65);
}

/* Soft sheen that catches the light in the top-left corner */
.glass::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(
    120% 80% at 0% 0%,
    rgba(255, 255, 255, 0.08),
    transparent 55%
  );
}

@supports not (
  (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))
) {
  .glass {
    background: rgba(17, 21, 44, 0.9);
  }
}

.logo-mark {
  background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #d946ef 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 10px 30px -8px rgba(139, 92, 246, 0.6);
}

.btn-glass {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}
.btn-glass:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.2);
}

.btn-primary {
  background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 55%, #d946ef 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.3),
    0 10px 28px -10px rgba(139, 92, 246, 0.7);
  transition:
    filter 0.2s ease,
    transform 0.2s ease;
}
.btn-primary:hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}

.btn-glass:focus-visible,
.btn-primary:focus-visible {
  outline: 2px solid #c4b5fd;
  outline-offset: 2px;
}

.btn-glass:disabled,
.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-glass:disabled:hover {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.12);
}
.btn-primary:disabled:hover {
  filter: none;
  transform: none;
}

.table-scroll {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
}
.table-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.table-scroll::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.18);
  border-radius: 9999px;
}
.table-scroll::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}
.table-scroll::-webkit-scrollbar-track {
  background: transparent;
}

@keyframes live-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.55);
  }
  50% {
    box-shadow: 0 0 0 5px rgba(52, 211, 153, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .btn-primary:hover {
    transform: none;
  }
}
</style>
