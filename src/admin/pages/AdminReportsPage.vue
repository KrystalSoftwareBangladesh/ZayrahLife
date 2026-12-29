<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ErrorState from '@/components/common/ErrorState.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import {
  customerMetrics,
  formatReportCount,
  formatReportMoney,
  growthLabel,
  groupShareRows,
  performanceMetrics,
  reportPeriodLabel,
  restockRows,
  signupTrendPoints,
  useReportsStore,
  type ReportKey,
  type ReportMetric
} from '@/stores/admin/reportsStore'
import type { ReportPeriod, SalesPerformanceTrendPoint } from '@/api/types'

/**
 * The reports center (issue #186): real data from the integrated reporting
 * endpoints (issue #129) behind one shared date range, with per-report CSV
 * export and print-friendly views. Each report keeps its own loading,
 * error and empty state — one failing endpoint never blanks the page.
 */
const store = useReportsStore()

type Tab = 'performance' | 'breakdown' | 'products' | 'customers'

const activeTab = ref<Tab>('performance')
const rangeInput = ref(30)

const DAY_PRESETS = [7, 30, 90, 180, 365]

const performance = computed(() => store.salesPerformance.data)
const byCategory = computed(() => store.salesByCategory.data)
const byBrand = computed(() => store.salesByBrand.data)
const topSelling = computed(() => store.topSelling.data)
const restockInsight = computed(() => store.restockInsight.data)
const customerOverview = computed(() => store.customerOverview.data)
const newCustomers = computed(() => store.newCustomers.data)

function periodLabel(period: ReportPeriod | undefined): string {
  return period ? reportPeriodLabel(period) : ''
}

function applyRange(days: number): void {
  if (!Number.isFinite(days)) return
  rangeInput.value = Math.min(365, Math.max(1, Math.round(days)))
  void store.fetchReports(rangeInput.value)
}

function refresh(): void {
  void store.fetchReports(store.days)
}

function printPage(): void {
  window.print()
}

const performanceCards = computed<ReportMetric[]>(() =>
  performance.value ? performanceMetrics(performance.value) : []
)

function exportCsv(key: ReportKey): void {
  store.exportReport(key)
}

// Daily trend bars scaled against the window's peak day.
interface TrendBar {
  date: string
  label: string
  heightPercent: number
  title: string
}

function revenueTrendBars(points: SalesPerformanceTrendPoint[]): TrendBar[] {
  const peak = Math.max(1, ...points.map(point => Number(point.revenue) || 0))
  return points.map(point => {
    const revenue = Number(point.revenue) || 0
    const date = new Date(point.date)
    return {
      date: point.date,
      label: Number.isNaN(date.getTime())
        ? point.date
        : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      heightPercent: Math.max(2, Math.round((revenue / peak) * 100)),
      title: `${point.date}: ${formatReportMoney(revenue)} · ${formatReportCount(point.order_count)} orders`
    }
  })
}

function signupTrendBars(points: ReturnType<typeof signupTrendPoints>): TrendBar[] {
  const peak = Math.max(1, ...points.map(point => point.count))
  return points.map(point => {
    const date = new Date(point.date)
    return {
      date: point.date,
      label: Number.isNaN(date.getTime())
        ? point.date
        : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      heightPercent: Math.max(2, Math.round((point.count / peak) * 100)),
      title: `${point.date}: ${formatReportCount(point.count)} new customers`
    }
  })
}

const revenueBars = computed(() => (performance.value ? revenueTrendBars(performance.value.daily_trend) : []))
const signupBars = computed(() => (newCustomers.value ? signupTrendBars(signupTrendPoints(newCustomers.value)) : []))

const categoryShareRows = computed(() =>
  byCategory.value ? groupShareRows(byCategory.value.categories, byCategory.value.total_sales) : []
)
const brandShareRows = computed(() =>
  byBrand.value ? groupShareRows(byBrand.value.brands, byBrand.value.total_sales) : []
)
const restockTableRows = computed(() => (restockInsight.value ? restockRows(restockInsight.value) : []))

onMounted(() => {
  rangeInput.value = store.days
  void store.fetchReports()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Page head + shared date-range controls -->
    <div class="flex flex-wrap items-start justify-between gap-4 print:hidden">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Reports Center</h1>
        <p class="text-gray-500 mt-1">Sales, product and customer reporting over one shared date range</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex bg-gray-100 rounded-lg p-1">
          <button
            v-for="preset in DAY_PRESETS"
            :key="preset"
            type="button"
            class="px-3 py-1.5 text-sm font-medium rounded-md transition-colors"
            :class="store.days === preset ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'"
            @click="applyRange(preset)"
          >
            {{ preset }}d
          </button>
        </div>
        <label class="flex items-center gap-2 text-sm text-gray-600">
          Custom
          <input
            v-model.number="rangeInput"
            type="number"
            min="1"
            max="365"
            class="w-20 px-2 py-1.5 border border-gray-300 rounded-lg text-sm"
          />
          days
        </label>
        <button
          type="button"
          class="px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
          @click="applyRange(rangeInput)"
        >
          Apply
        </button>
        <button
          type="button"
          class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="refresh"
        >
          Refresh
        </button>
        <button
          type="button"
          class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="printPage"
        >
          Print
        </button>
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex flex-wrap gap-2 print:hidden">
      <button
        v-for="tab in [
          { key: 'performance', label: 'Sales Performance' },
          { key: 'breakdown', label: 'Sales Breakdown' },
          { key: 'products', label: 'Products' },
          { key: 'customers', label: 'Customers' }
        ]"
        :key="tab.key"
        type="button"
        class="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
        :class="activeTab === tab.key ? 'bg-primary-700 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'"
        @click="activeTab = tab.key as Tab"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- ── Sales performance ─────────────────────────────────── -->
    <section v-if="activeTab === 'performance'" class="space-y-6">
      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">Sales Performance</h2>
            <p v-if="performance" class="text-sm text-gray-500 mt-1">{{ periodLabel(performance.period) }}</p>
          </div>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!performance"
            @click="exportCsv('salesPerformance')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.salesPerformance.loading" class="py-16 text-center text-gray-500">Loading sales performance…</div>
        <ErrorState
          v-else-if="store.salesPerformance.error"
          class="mt-6"
          :message="store.salesPerformance.error"
          @retry="store.retryReport('salesPerformance')"
        />
        <EmptyState
          v-else-if="!performance"
          class="mt-6"
          title="No sales performance data yet."
          description="Once orders arrive in this window the report will fill in."
        />
        <div v-else class="mt-6 space-y-6">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div
              v-for="metric in performanceCards"
              :key="metric.label"
              class="p-4 rounded-lg bg-gray-50 border border-gray-100"
            >
              <div class="text-xs font-medium uppercase tracking-wide text-gray-500">{{ metric.label }}</div>
              <div class="text-2xl font-bold text-gray-900 mt-1">{{ metric.value }}</div>
              <div
                v-if="metric.trend !== null && metric.trend !== undefined"
                class="text-xs mt-1"
                :class="metric.trend >= 0 ? 'text-green-600' : 'text-red-600'"
              >
                {{ growthLabel(metric.trend) }} vs previous period
              </div>
              <div v-if="metric.sub" class="text-xs mt-1 text-gray-500">{{ metric.sub }}</div>
            </div>
          </div>

          <div>
            <h3 class="text-sm font-semibold text-gray-900 mb-3">Daily revenue trend</h3>
            <div class="flex items-end gap-1 h-40 border-b border-gray-200">
              <div
                v-for="bar in revenueBars"
                :key="bar.date"
                class="flex-1 min-w-[4px] bg-primary-500/80 rounded-t"
                :style="{ height: `${bar.heightPercent}%` }"
                :title="bar.title"
              ></div>
            </div>
            <div class="flex justify-between mt-2 text-xs text-gray-500">
              <span>{{ revenueBars[0]?.label }}</span>
              <span>{{ revenueBars[revenueBars.length - 1]?.label }}</span>
            </div>
          </div>

          <div v-if="performance.last_order" class="p-4 rounded-lg bg-gray-50 border border-gray-100 text-sm text-gray-600">
            <span class="font-medium text-gray-900">Last order:</span>
            {{ performance.last_order.customer_name }} ·
            {{ formatReportMoney(performance.last_order.total_amount) }} ·
            {{ performance.last_order.sale_date }}
          </div>
        </div>
      </div>
    </section>

    <!-- ── Sales breakdown: category + brand ─────────────────── -->
    <section v-if="activeTab === 'breakdown'" class="space-y-6">
      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">Sales by Category</h2>
            <p v-if="byCategory" class="text-sm text-gray-500 mt-1">
              {{ periodLabel(byCategory.period) }} · total {{ formatReportMoney(byCategory.total_sales) }}
            </p>
          </div>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!byCategory"
            @click="exportCsv('salesByCategory')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.salesByCategory.loading" class="py-16 text-center text-gray-500">Loading category sales…</div>
        <ErrorState
          v-else-if="store.salesByCategory.error"
          class="mt-6"
          :message="store.salesByCategory.error"
          @retry="store.retryReport('salesByCategory')"
        />
        <EmptyState
          v-else-if="categoryShareRows.length === 0"
          class="mt-6"
          title="No category sales in this window."
        />
        <div v-else class="overflow-x-auto mt-6">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sales</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Units</th>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase w-48">Share</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200">
              <tr v-for="row in categoryShareRows" :key="`${row.id ?? 'none'}-${row.name}`">
                <td class="px-4 py-3 font-medium text-gray-900">{{ row.name }}</td>
                <td class="px-4 py-3 text-right text-gray-900">{{ formatReportMoney(row.salesAmount) }}</td>
                <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(row.unitsSold) }}</td>
                <td class="px-4 py-3">
                  <div class="w-full bg-gray-100 rounded-full h-2">
                    <div class="bg-primary-600 h-2 rounded-full" :style="{ width: `${row.sharePercent}%` }"></div>
                  </div>
                  <div class="text-xs text-gray-500 mt-1">{{ row.sharePercent }}%</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">Sales by Brand</h2>
            <p v-if="byBrand" class="text-sm text-gray-500 mt-1">
              {{ periodLabel(byBrand.period) }} · total {{ formatReportMoney(byBrand.total_sales) }}
            </p>
          </div>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!byBrand"
            @click="exportCsv('salesByBrand')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.salesByBrand.loading" class="py-16 text-center text-gray-500">Loading brand sales…</div>
        <ErrorState
          v-else-if="store.salesByBrand.error"
          class="mt-6"
          :message="store.salesByBrand.error"
          @retry="store.retryReport('salesByBrand')"
        />
        <EmptyState
          v-else-if="brandShareRows.length === 0"
          class="mt-6"
          title="No brand sales in this window."
        />
        <div v-else class="overflow-x-auto mt-6">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Brand</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sales</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Units</th>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase w-48">Share</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200">
              <tr v-for="row in brandShareRows" :key="`${row.id ?? 'none'}-${row.name}`">
                <td class="px-4 py-3 font-medium text-gray-900">{{ row.name }}</td>
                <td class="px-4 py-3 text-right text-gray-900">{{ formatReportMoney(row.salesAmount) }}</td>
                <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(row.unitsSold) }}</td>
                <td class="px-4 py-3">
                  <div class="w-full bg-gray-100 rounded-full h-2">
                    <div class="bg-gold-500 h-2 rounded-full" :style="{ width: `${row.sharePercent}%` }"></div>
                  </div>
                  <div class="text-xs text-gray-500 mt-1">{{ row.sharePercent }}%</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ── Products: top selling + restock insight ───────────── -->
    <section v-if="activeTab === 'products'" class="space-y-6">
      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">Top Selling Products</h2>
            <p v-if="topSelling" class="text-sm text-gray-500 mt-1">{{ periodLabel(topSelling.period) }}</p>
          </div>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!topSelling"
            @click="exportCsv('topSelling')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.topSelling.loading" class="py-16 text-center text-gray-500">Loading top sellers…</div>
        <ErrorState
          v-else-if="store.topSelling.error"
          class="mt-6"
          :message="store.topSelling.error"
          @retry="store.retryReport('topSelling')"
        />
        <EmptyState
          v-else-if="!topSelling || topSelling.products.length === 0"
          class="mt-6"
          title="No product sales in this window."
        />
        <div v-else class="overflow-x-auto mt-6">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Units Sold</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Orders</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200">
              <tr v-for="(product, index) in topSelling.products" :key="product.slug">
                <td class="px-4 py-3">
                  <span class="w-6 h-6 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-xs font-bold">
                    {{ index + 1 }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <div class="flex items-center gap-3">
                    <img
                      v-if="product.default_image"
                      :src="product.default_image"
                      :alt="product.product_name"
                      class="w-10 h-10 rounded object-cover bg-gray-100"
                    />
                    <span class="font-medium text-gray-900">{{ product.product_name }}</span>
                  </div>
                </td>
                <td class="px-4 py-3 text-right font-medium text-gray-900">{{ formatReportCount(product.sold_units) }}</td>
                <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(product.order_count) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">Restock Insight</h2>
            <p v-if="restockInsight" class="text-sm text-gray-500 mt-1">
              {{ periodLabel(restockInsight.period) }} · covering {{ restockInsight.cover_days }} days
            </p>
          </div>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!restockInsight"
            @click="exportCsv('restockInsight')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.restockInsight.loading" class="py-16 text-center text-gray-500">Loading restock insight…</div>
        <ErrorState
          v-else-if="store.restockInsight.error"
          class="mt-6"
          :message="store.restockInsight.error"
          @retry="store.retryReport('restockInsight')"
        />
        <EmptyState
          v-else-if="restockTableRows.length === 0"
          class="mt-6"
          title="Nothing needs restocking in this window."
          description="Products selling fast against low stock will appear here."
        />
        <div v-else class="overflow-x-auto mt-6">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sold (period)</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Days of Cover</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200">
              <tr v-for="row in restockTableRows" :key="row.slug">
                <td class="px-4 py-3 font-medium text-gray-900">{{ row.productName }}</td>
                <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(row.soldUnits) }}</td>
                <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(row.currentStock) }}</td>
                <td class="px-4 py-3 text-right">
                  <span
                    class="px-2 py-1 text-xs font-medium rounded-full"
                    :class="row.daysOfCover <= 3 ? 'bg-red-100 text-red-800' : row.daysOfCover <= 7 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'"
                  >
                    {{ formatReportCount(row.daysOfCover) }} days
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ── Customers: overview + new-customer trend ──────────── -->
    <section v-if="activeTab === 'customers'" class="space-y-6">
      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-gray-900">Customer Overview</h2>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!customerOverview"
            @click="exportCsv('customerOverview')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.customerOverview.loading" class="py-16 text-center text-gray-500">Loading customer overview…</div>
        <ErrorState
          v-else-if="store.customerOverview.error"
          class="mt-6"
          :message="store.customerOverview.error"
          @retry="store.retryReport('customerOverview')"
        />
        <EmptyState
          v-else-if="!customerOverview"
          class="mt-6"
          title="No customer data yet."
        />
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          <div
            v-for="metric in customerMetrics(customerOverview)"
            :key="metric.label"
            class="p-4 rounded-lg bg-gray-50 border border-gray-100"
          >
            <div class="text-xs font-medium uppercase tracking-wide text-gray-500">{{ metric.label }}</div>
            <div class="text-2xl font-bold text-gray-900 mt-1">{{ metric.value }}</div>
            <div v-if="metric.sub" class="text-xs mt-1 text-gray-500">{{ metric.sub }}</div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">New Customers</h2>
            <p v-if="newCustomers" class="text-sm text-gray-500 mt-1">{{ periodLabel(newCustomers.period) }}</p>
          </div>
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors print:hidden"
            :disabled="!newCustomers"
            @click="exportCsv('newCustomers')"
          >
            Export CSV
          </button>
        </div>

        <div v-if="store.newCustomers.loading" class="py-16 text-center text-gray-500">Loading signups…</div>
        <ErrorState
          v-else-if="store.newCustomers.error"
          class="mt-6"
          :message="store.newCustomers.error"
          @retry="store.retryReport('newCustomers')"
        />
        <EmptyState
          v-else-if="signupBars.length === 0"
          class="mt-6"
          title="No signups in this window."
        />
        <div v-else class="mt-6">
          <div class="flex items-end gap-1 h-40 border-b border-gray-200">
            <div
              v-for="bar in signupBars"
              :key="bar.date"
              class="flex-1 min-w-[4px] bg-gold-500/90 rounded-t"
              :style="{ height: `${bar.heightPercent}%` }"
              :title="bar.title"
            ></div>
          </div>
          <div class="flex justify-between mt-2 text-xs text-gray-500">
            <span>{{ signupBars[0]?.label }}</span>
            <span>{{ signupBars[signupBars.length - 1]?.label }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
