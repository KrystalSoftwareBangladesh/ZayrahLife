import { computed, ref, type Ref } from 'vue'
import { defineStore } from 'pinia'
import { salesApi } from '@/api/sales'
import { productsApi } from '@/api/products'
import { customersApi } from '@/api/customers'
import { formatApiError } from '@/utils/apiErrors'
import type {
  CustomerOverviewReport,
  CustomerSignupReport,
  ProductOverviewReport,
  RecentOrderSummary,
  ReportPeriod,
  RestockInsightReport,
  SaleCountSummary,
  SalePendingCount,
  SalesByBrandReport,
  SalesByCategoryReport,
  SalesPerformanceReport,
  SalesReportGroupRow,
  TopSellingProductsReport
} from '@/api/types'

/**
 * Admin dashboard state (issue #129): every panel is loaded from the
 * real reporting endpoints (`/api/v1/sales/reports/*`, `…/summary`,
 * `…/pending-count`, `/api/v1/products/top-selling|reports/*`,
 * `/api/v1/customers/reports/*`) — no mock data anywhere. Each panel
 * carries its own loading/error state so one failing report never
 * blanks the page, and the raw payloads are mapped into the view models
 * below (numbers, labels, shares) that the page renders.
 */

/** Period choices shared by every period-scoped report (`days`, 1–365). */
export const DASHBOARD_PERIOD_OPTIONS = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' }
]

/** Display labels for the sale-status keys the reports group by. */
export const SALE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  PACKAGED: 'Packaged',
  SHIPPED: 'Shipped',
  OUT_OF_DELIVERY: 'Out of Delivery',
  DELIVERED: 'Delivered',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled'
}

export type DashboardKpiFormat = 'money' | 'count'

export interface DashboardKpi {
  id: string
  title: string
  value: number
  format: DashboardKpiFormat
  /** StatCard icon key (`users`, `check`, `clock`, `file`, `bdt`, `alert`). */
  icon: string
  color: 'primary' | 'green' | 'blue' | 'yellow' | 'red' | 'purple'
  hint?: string
}

export interface DashboardGrowthStat {
  id: string
  title: string
  /** Percentage vs. the previous period; null when it has no baseline. */
  growth: number | null
  previous: number
  previousFormat: DashboardKpiFormat
}

export interface TrendPoint {
  date: string
  /** `MM-DD` of the point's date, for the axis. */
  label: string
  revenue: number
  orders: number
}

export interface TrendChart {
  points: TrendPoint[]
  maxRevenue: number
  maxOrders: number
  totalRevenue: number
  totalOrders: number
}

export interface BarRow {
  key: string
  label: string
  value: number
  unitsSold: number
  /** Share of the report's `total_sales`, percent (0–100, one decimal). */
  share: number
}

export interface RecentOrderRow {
  invoiceNumber: string | null
  customerName: string
  itemNames: string[]
  status: string
  statusLabel: string
  total: number
}

export interface AttentionItem {
  id: string
  title: string
  detail: string
  severity: 'danger' | 'warning'
}

export interface StatusCountRow {
  status: string
  label: string
  count: number
}

/** DRF renders DecimalFields as strings; reports mix both. */
function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : 0
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function mapBarRows(rows: SalesReportGroupRow[], totalSales: number): BarRow[] {
  return rows
    .map(row => ({
      key: row.slug ?? `row-${row.id ?? row.name}`,
      label: row.name,
      value: toNumber(row.sales_amount),
      unitsSold: row.units_sold,
      share: totalSales > 0 ? round1((toNumber(row.sales_amount) / totalSales) * 100) : 0
    }))
    .sort((a, b) => b.value - a.value)
}

function createPanel<T>() {
  const data: Ref<T | null> = ref(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** Loads the panel; failures land in `error`, never in `data`. */
  async function load(run: () => Promise<T>, fallback: string): Promise<void> {
    loading.value = true
    error.value = null
    try {
      data.value = await run()
    } catch (err) {
      error.value = formatApiError(err, fallback)
      data.value = null
    } finally {
      loading.value = false
    }
  }

  return { data, loading, error, load }
}

/**
 * Dashboard panels over the integrated reporting endpoints. Every
 * fetch is independent and errors are isolated per panel; the computed
 * view models (KPIs, charts, attention items) are the single mapping
 * layer between the API payloads and the page.
 */
export const useAdminDashboardStore = defineStore('adminDashboard', () => {
  const days = ref(90)

  const performance = createPanel<SalesPerformanceReport>()
  const countSummary = createPanel<SaleCountSummary>()
  const pendingCount = createPanel<SalePendingCount>()
  const recentOrders = createPanel<RecentOrderSummary[]>()
  const salesByCategory = createPanel<SalesByCategoryReport>()
  const salesByBrand = createPanel<SalesByBrandReport>()
  const topSelling = createPanel<TopSellingProductsReport>()
  const productOverview = createPanel<ProductOverviewReport>()
  const restockInsight = createPanel<RestockInsightReport>()
  const customerOverview = createPanel<CustomerOverviewReport>()
  const newCustomers = createPanel<CustomerSignupReport>()

  /** Reloads the period-scoped panels (the period selector). */
  async function setDays(value: number): Promise<void> {
    days.value = value
    await Promise.all([
      performance.load(async () => (await salesApi.performanceReport({ days: value })).data, 'Failed to load the sales performance report'),
      salesByCategory.load(async () => (await salesApi.salesByCategory(value)).data, 'Failed to load the category report'),
      salesByBrand.load(async () => (await salesApi.salesByBrand(value)).data, 'Failed to load the brand report'),
      topSelling.load(async () => (await productsApi.topSelling(value)).data, 'Failed to load the top-selling products'),
      restockInsight.load(async () => (await productsApi.restockInsight({ days: value })).data, 'Failed to load the restock insight'),
      newCustomers.load(async () => (await customersApi.newCustomersReport(value)).data, 'Failed to load the new-customer report')
    ])
  }

  /** Loads every panel in parallel, one failure per panel at most. */
  async function fetchAll(): Promise<void> {
    await Promise.all([
      performance.load(async () => (await salesApi.performanceReport({ days: days.value })).data, 'Failed to load the sales performance report'),
      countSummary.load(async () => (await salesApi.countSummary()).data, 'Failed to load the order status counts'),
      pendingCount.load(async () => (await salesApi.pendingCount()).data, 'Failed to load the pending-order count'),
      recentOrders.load(async () => (await salesApi.recentOrders()).data, 'Failed to load the recent orders'),
      salesByCategory.load(async () => (await salesApi.salesByCategory(days.value)).data, 'Failed to load the category report'),
      salesByBrand.load(async () => (await salesApi.salesByBrand(days.value)).data, 'Failed to load the brand report'),
      topSelling.load(async () => (await productsApi.topSelling(days.value)).data, 'Failed to load the top-selling products'),
      productOverview.load(() => productsApi.reportsOverview(), 'Failed to load the catalog overview'),
      restockInsight.load(async () => (await productsApi.restockInsight({ days: days.value })).data, 'Failed to load the restock insight'),
      customerOverview.load(() => customersApi.reportsOverview(), 'Failed to load the customer overview'),
      newCustomers.load(async () => (await customersApi.newCustomersReport(days.value)).data, 'Failed to load the new-customer report')
    ])
  }

  /** Reloads everything (the refresh button). */
  async function refresh(): Promise<void> {
    await fetchAll()
  }

  // ── View models ──────────────────────────────────────────────

  const performancePeriod = computed(() => performance.data.value?.period ?? null)

  const kpis = computed<DashboardKpi[]>(() => {
    const overview = performance.data.value?.overview ?? null
    const cards: DashboardKpi[] = []

    if (overview) {
      cards.push(
        {
          id: 'total-orders',
          title: 'Total Orders',
          value: overview.total_orders,
          format: 'count',
          icon: 'file',
          color: 'blue'
        },
        {
          id: 'total-revenue',
          title: 'Total Revenue',
          value: toNumber(overview.total_revenue),
          format: 'money',
          icon: 'bdt',
          color: 'green'
        },
        {
          id: 'average-order-value',
          title: 'Average Order Value',
          value: toNumber(overview.average_order_value),
          format: 'money',
          icon: 'bdt',
          color: 'primary'
        },
        {
          id: 'delivered-amount',
          title: 'Delivered Order Amount',
          value: toNumber(overview.delivered_order_amount),
          format: 'money',
          icon: 'check',
          color: 'purple'
        }
      )
    }

    if (pendingCount.data.value) {
      cards.push({
        id: 'pending-orders',
        title: 'Pending Orders',
        value: pendingCount.data.value.pending_orders,
        format: 'count',
        icon: 'clock',
        color: 'yellow'
      })
    }

    if (performance.data.value) {
      cards.push({
        id: 'today-orders',
        title: "Today's Orders",
        value: performance.data.value.today_orders,
        format: 'count',
        icon: 'file',
        color: 'blue'
      })
    }

    if (customerOverview.data.value) {
      const customers = customerOverview.data.value
      cards.push(
        {
          id: 'total-customers',
          title: 'Total Customers',
          value: customers.total_customers,
          format: 'count',
          icon: 'users',
          color: 'primary',
          hint: `${customers.ordering_customers} have ordered`
        },
        {
          id: 'new-customers-30d',
          title: 'New Customers (30 days)',
          value: customers.new_last_30_days,
          format: 'count',
          icon: 'users',
          color: 'green'
        }
      )
    }

    return cards
  })

  const growthStats = computed<DashboardGrowthStat[]>(() => {
    const comparison = performance.data.value?.comparison ?? null
    if (!comparison) return []
    return [
      {
        id: 'orders',
        title: 'Orders',
        growth: comparison.order_growth_percentage,
        previous: comparison.previous_period_orders,
        previousFormat: 'count'
      },
      {
        id: 'revenue',
        title: 'Revenue',
        growth: comparison.revenue_growth_percentage,
        previous: toNumber(comparison.previous_period_revenue),
        previousFormat: 'money'
      }
    ]
  })

  const trendChart = computed<TrendChart | null>(() => {
    const report = performance.data.value
    if (!report) return null
    const points: TrendPoint[] = report.daily_trend.map(point => ({
      date: point.date,
      label: point.date.slice(5),
      revenue: toNumber(point.revenue),
      orders: point.order_count
    }))
    return {
      points,
      maxRevenue: Math.max(1, ...points.map(point => point.revenue)),
      maxOrders: Math.max(1, ...points.map(point => point.orders)),
      totalRevenue: toNumber(report.overview.total_revenue),
      totalOrders: report.overview.total_orders
    }
  })

  const categoryBars = computed<BarRow[]>(() => {
    const report = salesByCategory.data.value
    if (!report) return []
    return mapBarRows(report.categories, toNumber(report.total_sales))
  })

  const brandBars = computed<BarRow[]>(() => {
    const report = salesByBrand.data.value
    if (!report) return []
    return mapBarRows(report.brands, toNumber(report.total_sales))
  })

  const topProducts = computed(() => topSelling.data.value?.products ?? [])

  const recentOrderRows = computed<RecentOrderRow[]>(() =>
    (recentOrders.data.value ?? []).map(order => ({
      invoiceNumber: order.invoice_number,
      customerName: order.customer_name,
      itemNames: order.items.map(item => item.name),
      status: order.status,
      statusLabel: SALE_STATUS_LABELS[order.status] ?? order.status,
      total: toNumber(order.total)
    }))
  )

  const statusCounts = computed<StatusCountRow[]>(() => {
    const summary = countSummary.data.value
    if (!summary) return []
    return Object.entries(summary)
      .map(([status, count]) => ({
        status,
        label: SALE_STATUS_LABELS[status] ?? status,
        count
      }))
      .sort((a, b) => b.count - a.count)
  })

  /**
   * Attention panel: restock urgency (high sales velocity against low
   * stock) plus catalog gaps from the products overview. Counts of
   * zero are omitted — a gap nobody has is not an action.
   */
  const attentionItems = computed<AttentionItem[]>(() => {
    const items: AttentionItem[] = []

    for (const product of restockInsight.data.value?.products ?? []) {
      items.push({
        id: `restock-${product.slug}`,
        title: product.product_name,
        detail: `${product.days_of_cover} days of cover · ${product.current_stock} in stock · ${product.sold_units} sold`,
        severity: product.days_of_cover < 3 ? 'danger' : 'warning'
      })
    }

    const overview = productOverview.data.value
    if (overview) {
      const gaps: Array<{ id: string; title: string; count: number }> = [
        { id: 'out-of-stock', title: 'Products out of stock', count: overview.out_of_stock },
        { id: 'zero-price', title: 'Products with no price', count: overview.zero_price },
        { id: 'no-image', title: 'Products with no image', count: overview.no_image },
        { id: 'no-category', title: 'Products with no category', count: overview.no_category },
        { id: 'no-brand', title: 'Products with no brand', count: overview.no_brand },
        { id: 'needs-attention', title: 'Products flagged as needing attention', count: overview.needs_attention }
      ]
      for (const gap of gaps) {
        if (gap.count > 0) {
          items.push({
            id: `gap-${gap.id}`,
            title: gap.title,
            detail: `${gap.count} product${gap.count === 1 ? '' : 's'}`,
            severity: 'warning'
          })
        }
      }
    }

    return items
  })

  /** Days-by-day signup trend for the customer panel's mini chart. */
  const signupChart = computed<TrendChart | null>(() => {
    const report = newCustomers.data.value
    if (!report) return null
    const points: TrendPoint[] = report.daily_trend.map(point => ({
      date: point.date,
      label: point.date.slice(5),
      revenue: 0,
      orders: point.count
    }))
    return {
      points,
      maxRevenue: 1,
      maxOrders: Math.max(1, ...points.map(point => point.orders)),
      totalRevenue: 0,
      totalOrders: points.reduce((sum, point) => sum + point.orders, 0)
    }
  })

  /** Formatted as `start – end`; empty until a report has loaded. */
  const periodLabel = computed(() => {
    const period: ReportPeriod | null = performancePeriod.value
    if (!period) return ''
    return `${period.start_date} – ${period.end_date}`
  })

  return {
    days,
    performance,
    countSummary,
    pendingCount,
    recentOrders,
    salesByCategory,
    salesByBrand,
    topSelling,
    productOverview,
    restockInsight,
    customerOverview,
    newCustomers,
    setDays,
    fetchAll,
    refresh,
    kpis,
    growthStats,
    trendChart,
    categoryBars,
    brandBars,
    topProducts,
    recentOrderRows,
    statusCounts,
    attentionItems,
    signupChart,
    periodLabel
  }
})

export default useAdminDashboardStore
