<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import StatCard from '@/components/admin/StatCard.vue'
import {
  useAdminDashboardStore,
  DASHBOARD_PERIOD_OPTIONS
} from '@/stores/admin/dashboardStore'

const dashboard = useAdminDashboardStore()

onMounted(() => {
  void dashboard.refresh()
})

// ── KPI drill-downs (issue #163) ─────────────────────────────────
// Every KPI card links to the admin list behind its number. The query
// params follow the list pages' filter vocabulary (`status`, `search`);
// pages that predate the shared filter convention simply ignore them and
// open the full list.
const kpiLinks: Record<string, RouteLocationRaw> = {
  'total-orders': { name: 'admin-orders' },
  'total-revenue': { name: 'admin-orders' },
  'average-order-value': { name: 'admin-orders' },
  'delivered-amount': { name: 'admin-orders', query: { status: 'DELIVERED' } },
  'pending-orders': { name: 'admin-orders', query: { status: 'PENDING' } },
  'today-orders': { name: 'admin-orders', query: { date: 'today' } },
  'total-customers': { name: 'admin-customers' },
  'new-customers-30d': { name: 'admin-customers', query: { range: '30d' } }
}

const kpiLinkFor = (id: string): RouteLocationRaw => kpiLinks[id] ?? { name: 'admin-orders' }

const ordersByStatusLink = (status: string): RouteLocationRaw => ({
  name: 'admin-orders',
  query: { status }
})

const attentionLinkFor = (id: string): RouteLocationRaw => {
  // Restock rows carry the product slug in their id; the catalog gaps map
  // onto the products list's attention filter.
  if (id.startsWith('restock-')) {
    return { name: 'admin-products', query: { search: id.slice('restock-'.length) } }
  }
  return { name: 'admin-products', query: { attention: id.replace(/^gap-/, '') } }
}

// Display formatting lives at the edge: the store maps report payloads
// into plain numbers, the page renders money/counts/percentages.
const formatMoney = (value: number): string =>
  `৳${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const formatCount = (value: number): string => value.toLocaleString('en-US')

const formatKpi = (value: number, format: 'money' | 'count'): string =>
  format === 'money' ? formatMoney(value) : formatCount(value)

const formatGrowth = (growth: number | null): string =>
  growth === null ? '—' : `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`

const growthClass = (growth: number | null): string =>
  growth === null ? 'text-gray-400' : growth >= 0 ? 'text-green-600' : 'text-red-600'

const statusBadgeClass = (status: string): string => {
  switch (status) {
    case 'PENDING':
    case 'CONFIRMED':
      return 'bg-yellow-100 text-yellow-800'
    case 'PROCESSING':
    case 'PACKAGED':
      return 'bg-blue-100 text-blue-800'
    case 'SHIPPED':
    case 'OUT_OF_DELIVERY':
      return 'bg-purple-100 text-purple-800'
    case 'DELIVERED':
      return 'bg-green-100 text-green-800'
    case 'RETURNED':
    case 'CANCELLED':
      return 'bg-red-100 text-red-800'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

const changePeriod = (event: Event): void => {
  const value = Number((event.target as HTMLSelectElement).value)
  void dashboard.setDays(value)
}

const lastOrderLabel = computed(() => {
  const order = dashboard.performance.data?.last_order ?? null
  if (!order) return 'None yet'
  return `${order.customer_name} · ${formatMoney(Number(order.total_amount))}`
})

const trendRangeLabel = computed(() => {
  const chart = dashboard.trendChart
  if (!chart || chart.points.length === 0) return ''
  return `${chart.points[0].label} – ${chart.points[chart.points.length - 1].label}`
})

const trendRevenueLabel = computed(() =>
  dashboard.trendChart ? formatMoney(dashboard.trendChart.totalRevenue) : '—'
)

const trendOrdersLabel = computed(() =>
  dashboard.trendChart ? formatCount(dashboard.trendChart.totalOrders) : '—'
)

const signupTotalLabel = computed(() =>
  dashboard.signupChart ? formatCount(dashboard.signupChart.totalOrders) : '0'
)

// ── Trend chart geometry (inline SVG; no shared chart components) ──

interface TrendBar {
  key: string
  x: number
  y: number
  height: number
}

const trendGeometry = computed(() => {
  const chart = dashboard.trendChart
  if (!chart || chart.points.length === 0) return null
  const width = 600
  const height = 150
  const step = width / chart.points.length
  const barWidth = Math.max(1, step * 0.6)
  const bars: TrendBar[] = chart.points.map((point, index) => {
    const barHeight = (point.revenue / chart.maxRevenue) * height
    return {
      key: point.date,
      x: index * step + (step - barWidth) / 2,
      y: height - barHeight,
      height: Math.max(point.revenue > 0 ? 1 : 0, barHeight)
    }
  })
  const line = chart.points
    .map((point, index) => `${((index + 0.5) * step).toFixed(2)},${(height - (point.orders / chart.maxOrders) * height).toFixed(2)}`)
    .join(' ')
  return { width, height, barWidth, bars, line }
})

const signupBars = computed<TrendBar[]>(() => {
  const chart = dashboard.signupChart
  if (!chart || chart.points.length === 0) return []
  const width = 600
  const height = 60
  const step = width / chart.points.length
  const barWidth = Math.max(1, step * 0.6)
  return chart.points.map((point, index) => {
    const barHeight = (point.orders / chart.maxOrders) * height
    return {
      key: point.date,
      x: index * step + (step - barWidth) / 2,
      y: height - barHeight,
      height: Math.max(point.orders > 0 ? 1 : 0, barHeight)
    }
  })
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p class="text-gray-500 mt-1">
          Business overview from the live sales, catalog and customer reports
          <span v-if="dashboard.periodLabel">· {{ dashboard.periodLabel }}</span>
        </p>
      </div>
      <div class="flex items-center gap-3">
        <select
          :value="dashboard.days"
          class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          @change="changePeriod"
        >
          <option v-for="option in DASHBOARD_PERIOD_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
        <button
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="dashboard.refresh()"
        >
          Refresh
        </button>
      </div>
    </div>

    <!-- KPI grid -->
    <div>
      <p v-if="dashboard.performance.loading" class="text-sm text-gray-500 mb-2">Loading the reports…</p>
      <div v-if="dashboard.kpis.length" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <RouterLink
          v-for="stat in dashboard.kpis"
          :key="stat.id"
          :to="kpiLinkFor(stat.id)"
          class="block rounded-lg transition hover:ring-2 hover:ring-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
          :title="`Open the ${stat.title.toLowerCase()} list`"
        >
          <StatCard
            :title="stat.title"
            :value="formatKpi(stat.value, stat.format)"
            :icon="stat.icon"
            :color="stat.color"
          />
        </RouterLink>
      </div>
      <div
        v-else-if="!dashboard.performance.loading"
        class="bg-white rounded-lg shadow-sm border border-gray-200 p-6 text-sm text-gray-500"
      >
        <p v-if="dashboard.performance.error" class="text-red-600">{{ dashboard.performance.error }}</p>
        <p v-else>No report data yet.</p>
      </div>
    </div>

    <!-- Growth vs the previous period -->
    <div v-if="dashboard.growthStats.length" class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div class="flex flex-wrap items-center gap-x-10 gap-y-3">
        <div v-for="stat in dashboard.growthStats" :key="stat.id">
          <p class="text-sm text-gray-500">{{ stat.title }} vs previous period</p>
          <p class="text-xl font-bold" :class="growthClass(stat.growth)">
            {{ formatGrowth(stat.growth) }}
            <span class="text-sm font-normal text-gray-400">
              (prev: {{ formatKpi(stat.previous, stat.previousFormat) }})
            </span>
          </p>
        </div>
        <div v-if="dashboard.performance.data">
          <p class="text-sm text-gray-500">Last order</p>
          <p class="text-sm font-medium text-gray-900">{{ lastOrderLabel }}</p>
        </div>
      </div>
    </div>

    <!-- Sales trend -->
    <div class="bg-white rounded-lg shadow-sm border border-gray-200">
      <div class="px-6 py-4 border-b border-gray-200">
        <h2 class="text-lg font-semibold text-gray-900">Sales trend</h2>
        <p class="text-sm text-gray-500">
          Daily revenue (bars) and order count (line) for the selected period
        </p>
      </div>
      <div class="p-6">
        <p v-if="dashboard.performance.loading" class="text-sm text-gray-500">Loading the daily trend…</p>
        <p v-else-if="dashboard.performance.error" class="text-sm text-red-600">{{ dashboard.performance.error }}</p>
        <template v-else-if="trendGeometry">
          <svg
            :viewBox="`0 0 ${trendGeometry.width} ${trendGeometry.height}`"
            class="w-full h-44"
            preserveAspectRatio="none"
            role="img"
            aria-label="Daily revenue and order trend"
          >
            <rect
              v-for="bar in trendGeometry.bars"
              :key="bar.key"
              :x="bar.x"
              :y="bar.y"
              :width="trendGeometry.barWidth"
              :height="bar.height"
              class="fill-primary-300"
            />
            <polyline
              :points="trendGeometry.line"
              fill="none"
              class="stroke-primary-700"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <div class="flex flex-wrap items-center justify-between gap-3 mt-3 text-sm text-gray-500">
            <span>{{ trendRangeLabel }}</span>
            <span class="flex items-center gap-4">
              <span class="flex items-center gap-1">
                <span class="inline-block w-3 h-3 bg-primary-300 rounded-sm"></span>
                Revenue: {{ trendRevenueLabel }}
              </span>
              <span class="flex items-center gap-1">
                <span class="inline-block w-3 h-0.5 bg-primary-700"></span>
                Orders: {{ trendOrdersLabel }}
              </span>
            </span>
          </div>
        </template>
        <p v-else class="text-sm text-gray-500">No orders in this period.</p>
      </div>
    </div>

    <!-- Category + brand charts -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="px-6 py-4 border-b border-gray-200">
          <h2 class="text-lg font-semibold text-gray-900">Sales by category</h2>
          <p class="text-sm text-gray-500">Top-level product categories, excluding cancelled and returned sales</p>
        </div>
        <div class="p-6">
          <p v-if="dashboard.salesByCategory.loading" class="text-sm text-gray-500">Loading the category report…</p>
          <p v-else-if="dashboard.salesByCategory.error" class="text-sm text-red-600">{{ dashboard.salesByCategory.error }}</p>
          <div v-else-if="dashboard.categoryBars.length" class="space-y-3">
            <div v-for="row in dashboard.categoryBars" :key="row.key">
              <div class="flex items-center justify-between text-sm">
                <span class="text-gray-700">{{ row.label }}</span>
                <span class="text-gray-500">
                  {{ formatMoney(row.value) }} · {{ row.share }}% · {{ formatCount(row.unitsSold) }} units
                </span>
              </div>
              <div class="h-2 bg-gray-100 rounded mt-1">
                <div
                  class="h-2 bg-primary-500 rounded"
                  :style="{ width: `${Math.min(100, row.share)}%` }"
                ></div>
              </div>
            </div>
          </div>
          <p v-else class="text-sm text-gray-500">No sales recorded in this period.</p>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="px-6 py-4 border-b border-gray-200">
          <h2 class="text-lg font-semibold text-gray-900">Sales by brand</h2>
          <p class="text-sm text-gray-500">Product brands for the same period</p>
        </div>
        <div class="p-6">
          <p v-if="dashboard.salesByBrand.loading" class="text-sm text-gray-500">Loading the brand report…</p>
          <p v-else-if="dashboard.salesByBrand.error" class="text-sm text-red-600">{{ dashboard.salesByBrand.error }}</p>
          <div v-else-if="dashboard.brandBars.length" class="space-y-3">
            <div v-for="row in dashboard.brandBars" :key="row.key">
              <div class="flex items-center justify-between text-sm">
                <span class="text-gray-700">{{ row.label }}</span>
                <span class="text-gray-500">
                  {{ formatMoney(row.value) }} · {{ row.share }}% · {{ formatCount(row.unitsSold) }} units
                </span>
              </div>
              <div class="h-2 bg-gray-100 rounded mt-1">
                <div
                  class="h-2 bg-primary-500 rounded"
                  :style="{ width: `${Math.min(100, row.share)}%` }"
                ></div>
              </div>
            </div>
          </div>
          <p v-else class="text-sm text-gray-500">No sales recorded in this period.</p>
        </div>
      </div>
    </div>

    <!-- Top products + recent orders -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="px-6 py-4 border-b border-gray-200">
          <h2 class="text-lg font-semibold text-gray-900">Top selling products</h2>
          <p class="text-sm text-gray-500">By sold units in the selected period</p>
        </div>
        <div class="p-6">
          <p v-if="dashboard.topSelling.loading" class="text-sm text-gray-500">Loading the top sellers…</p>
          <p v-else-if="dashboard.topSelling.error" class="text-sm text-red-600">{{ dashboard.topSelling.error }}</p>
          <div v-else-if="dashboard.topProducts.length" class="space-y-3">
            <div
              v-for="product in dashboard.topProducts"
              :key="product.slug"
              class="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
            >
              <RouterLink
                :to="{ name: 'admin-products', query: { search: product.slug } }"
                class="font-medium text-gray-900 hover:text-primary-700 truncate"
              >
                {{ product.product_name }}
              </RouterLink>
              <span class="text-sm text-gray-500 whitespace-nowrap ml-4">
                {{ formatCount(product.sold_units) }} sold · {{ formatCount(product.order_count) }} orders
              </span>
            </div>
          </div>
          <p v-else class="text-sm text-gray-500">No product sales in this period.</p>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 class="text-lg font-semibold text-gray-900">Recent Orders</h2>
          <RouterLink to="/admin/orders" class="text-sm text-primary-600 hover:text-primary-700">
            View all
          </RouterLink>
        </div>
        <div class="p-6">
          <p v-if="dashboard.recentOrders.loading" class="text-sm text-gray-500">Loading the recent orders…</p>
          <p v-else-if="dashboard.recentOrders.error" class="text-sm text-red-600">{{ dashboard.recentOrders.error }}</p>
          <div v-else-if="dashboard.recentOrderRows.length" class="space-y-3">
            <div
              v-for="order in dashboard.recentOrderRows"
              :key="order.invoiceNumber ?? order.customerName"
              class="flex items-center justify-between py-3 border-b border-gray-100 last:border-0"
            >
              <div class="min-w-0">
                <p class="font-medium text-gray-900 truncate">{{ order.invoiceNumber ?? 'Draft order' }}</p>
                <p class="text-sm text-gray-500 truncate">
                  {{ order.customerName || 'Guest' }}
                  <span v-if="order.itemNames.length">· {{ order.itemNames.join(', ') }}</span>
                </p>
              </div>
              <div class="text-right whitespace-nowrap ml-4">
                <p class="font-medium text-gray-900">{{ formatMoney(order.total) }}</p>
                <span
                  :class="statusBadgeClass(order.status)"
                  class="inline-block px-2 py-0.5 text-xs font-medium rounded-full"
                >
                  {{ order.statusLabel }}
                </span>
              </div>
            </div>
          </div>
          <p v-else class="text-sm text-gray-500">No orders yet.</p>

          <div v-if="dashboard.statusCounts.length" class="mt-6 pt-4 border-t">
            <h3 class="text-sm font-medium text-gray-700 mb-2">Orders by status</h3>
            <div class="flex flex-wrap gap-2">
              <RouterLink
                v-for="row in dashboard.statusCounts"
                :key="row.status"
                :to="ordersByStatusLink(row.status)"
                :class="statusBadgeClass(row.status)"
                class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full hover:ring-2 hover:ring-primary-200 transition"
                :title="`Open the ${row.label.toLowerCase()} orders list`"
              >
                {{ row.label }}: {{ formatCount(row.count) }}
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Attention panel + customers -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="px-6 py-4 border-b border-gray-200">
          <h2 class="text-lg font-semibold text-gray-900">Needs attention</h2>
          <p class="text-sm text-gray-500">Restock urgency and catalog gaps</p>
        </div>
        <div class="p-6 space-y-4">
          <template v-if="dashboard.restockInsight.loading || dashboard.productOverview.loading">
            <p class="text-sm text-gray-500">Loading the attention panel…</p>
          </template>
          <template v-else>
            <div v-if="dashboard.restockInsight.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {{ dashboard.restockInsight.error }}
            </div>
            <div v-if="dashboard.productOverview.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {{ dashboard.productOverview.error }}
            </div>
            <div v-if="dashboard.attentionItems.length" class="space-y-3">
              <RouterLink
                v-for="item in dashboard.attentionItems"
                :key="item.id"
                :to="attentionLinkFor(item.id)"
                class="flex items-start gap-3 p-3 rounded-lg border hover:ring-2 hover:ring-primary-200 transition"
                :class="item.severity === 'danger' ? 'border-red-200 bg-red-50' : 'border-yellow-200 bg-yellow-50'"
              >
                <span
                  class="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold"
                  :class="item.severity === 'danger' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-800'"
                >
                  !
                </span>
                <div>
                  <p class="text-sm font-medium text-gray-900">{{ item.title }}</p>
                  <p class="text-sm text-gray-500">{{ item.detail }}</p>
                </div>
              </RouterLink>
            </div>
            <p v-else-if="!dashboard.restockInsight.error && !dashboard.productOverview.error" class="text-sm text-gray-500">
              Nothing needs attention right now.
            </p>
          </template>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">Customers</h2>
            <p class="text-sm text-gray-500">Signups and engagement from the customer reports</p>
          </div>
          <RouterLink to="/admin/customers" class="text-sm text-primary-600 hover:text-primary-700">
            View all
          </RouterLink>
        </div>
        <div class="p-6 space-y-4">
          <p v-if="dashboard.customerOverview.loading" class="text-sm text-gray-500">Loading the customer overview…</p>
          <p v-else-if="dashboard.customerOverview.error" class="text-sm text-red-600">{{ dashboard.customerOverview.error }}</p>
          <div v-else-if="dashboard.customerOverview.data" class="space-y-3">
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">Total customers</span>
              <span class="font-semibold">{{ formatCount(dashboard.customerOverview.data.total_customers) }}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">New in 30 days</span>
              <span class="font-semibold">{{ formatCount(dashboard.customerOverview.data.new_last_30_days) }}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">Ordering customers</span>
              <span class="font-semibold">
                {{ formatCount(dashboard.customerOverview.data.ordering_customers) }}
                <span class="text-gray-400 font-normal">
                  ({{ dashboard.customerOverview.data.conversion_rate ?? '—' }}%)
                </span>
              </span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">Repeat customers</span>
              <span class="font-semibold">
                {{ formatCount(dashboard.customerOverview.data.repeat_customers) }}
                <span class="text-gray-400 font-normal">
                  ({{ dashboard.customerOverview.data.repeat_rate ?? '—' }}%)
                </span>
              </span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-500">Reachable customers</span>
              <span class="font-semibold">
                {{ formatCount(dashboard.customerOverview.data.reachable_customers) }}
                <span class="text-gray-400 font-normal">
                  ({{ dashboard.customerOverview.data.reachable_rate ?? '—' }}%)
                </span>
              </span>
            </div>
          </div>

          <div class="pt-4 border-t">
            <h3 class="text-sm font-medium text-gray-700 mb-2">New customer signups</h3>
            <p v-if="dashboard.newCustomers.loading" class="text-sm text-gray-500">Loading the signup trend…</p>
            <p v-else-if="dashboard.newCustomers.error" class="text-sm text-red-600">{{ dashboard.newCustomers.error }}</p>
            <template v-else-if="signupBars.length">
              <svg
                viewBox="0 0 600 60"
                class="w-full h-16"
                preserveAspectRatio="none"
                role="img"
                aria-label="Daily new customer signups"
              >
                <rect
                  v-for="bar in signupBars"
                  :key="bar.key"
                  :x="bar.x"
                  :y="bar.y"
                  :width="2"
                  :height="bar.height"
                  class="fill-primary-500"
                />
              </svg>
              <p class="text-xs text-gray-500 mt-1">
                {{ signupTotalLabel }} new customers in this period
              </p>
            </template>
            <p v-else class="text-sm text-gray-500">No signups in this period.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
