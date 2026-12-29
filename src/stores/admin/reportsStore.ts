import { defineStore } from 'pinia'
import { ref, type Ref } from 'vue'
import { salesApi } from '@/api/sales'
import { productsApi } from '@/api/products'
import { customersApi } from '@/api/customers'
import { formatApiError } from '@/utils/apiErrors'
import type {
  CustomerOverviewReport,
  CustomerSignupReport,
  RestockInsightReport,
  SalesByBrandReport,
  SalesByCategoryReport,
  SalesPerformanceReport,
  SalesReportGroupRow,
  TopSellingProductsReport
} from '@/api/types'

/**
 * The reports center (issue #186): one store in front of the integrated
 * reporting endpoints (issue #129) — sales performance, by-category,
 * by-brand, top-selling, restock-insight, customers overview and
 * new-customers. Every period-scoped report shares one `days` window
 * (1–365); the mapping/CSV helpers below are pure so the tab views stay
 * thin and the mapping is unit-tested.
 */

export type ReportKey =
  | 'salesPerformance'
  | 'salesByCategory'
  | 'salesByBrand'
  | 'topSelling'
  | 'restockInsight'
  | 'customerOverview'
  | 'newCustomers'

export interface ReportSection<T> {
  data: T | null
  loading: boolean
  error: string | null
}

export interface ReportMetric {
  label: string
  value: string
  /** Small note under the value (comparison, denominator, …). */
  sub?: string
  /** Signed percentage vs the previous period; `null` renders no trend. */
  trend?: number | null
}

export interface GroupShareRow {
  id: number | null
  name: string
  salesAmount: number
  unitsSold: number
  /** Share of the report total, 0–100. */
  sharePercent: number
}

export interface RestockRow {
  productName: string
  slug: string
  soldUnits: number
  currentStock: number
  daysOfCover: number
}

export interface SignupTrendPoint {
  date: string
  count: number
}

export type CsvValue = string | number | null | undefined
export type CsvRow = CsvValue[]

/** Formatting helpers shared by the tab views (money is a DRF decimal string). */
export function formatReportMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const amount = Number(value)
  if (Number.isNaN(amount)) return '—'
  return `৳${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

export function formatReportCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-US')
}

/** `+12.4%` / `-8.0%` / `—` when the previous period had no data. */
export function growthLabel(percent: number | null | undefined): string {
  if (percent === null || percent === undefined || Number.isNaN(percent)) return '—'
  const sign = percent > 0 ? '+' : ''
  return `${sign}${percent.toFixed(1)}%`
}

/** "29 Nov 2026 – 29 Dec 2026 · 30 days". */
export function reportPeriodLabel(period: { days: number; start_date: string; end_date: string }): string {
  const format = (iso: string): string => {
    const date = new Date(iso)
    return Number.isNaN(date.getTime())
      ? iso
      : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }
  return `${format(period.start_date)} – ${format(period.end_date)} · ${period.days} days`
}

function money(value: string | number | null | undefined): number {
  const amount = Number(value ?? 0)
  return Number.isNaN(amount) ? 0 : amount
}

function money2(value: string | number | null | undefined): string {
  return money(value).toFixed(2)
}

function pct(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0
}

// ── Report → view mapping (pure, tested) ────────────────────────

export function performanceMetrics(report: SalesPerformanceReport): ReportMetric[] {
  return [
    {
      label: 'Orders',
      value: formatReportCount(report.overview.total_orders),
      sub: `previous period ${formatReportCount(report.comparison.previous_period_orders)}`,
      trend: report.comparison.order_growth_percentage
    },
    {
      label: 'Revenue',
      value: formatReportMoney(report.overview.total_revenue),
      sub: `previous period ${formatReportMoney(report.comparison.previous_period_revenue)}`,
      trend: report.comparison.revenue_growth_percentage
    },
    {
      label: 'Average order value',
      value: formatReportMoney(report.overview.average_order_value)
    },
    {
      label: 'Delivered order amount',
      value: formatReportMoney(report.overview.delivered_order_amount)
    },
    { label: 'Orders today', value: formatReportCount(report.today_orders) }
  ]
}

export function groupShareRows(rows: SalesReportGroupRow[], total: string | number): GroupShareRow[] {
  const totalAmount = money(total)
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    salesAmount: money(row.sales_amount),
    unitsSold: row.units_sold,
    sharePercent: Number(pct(money(row.sales_amount), totalAmount).toFixed(2))
  }))
}

export function restockRows(report: RestockInsightReport): RestockRow[] {
  return report.products.map(product => ({
    productName: product.product_name,
    slug: product.slug,
    soldUnits: product.sold_units,
    currentStock: product.current_stock,
    daysOfCover: product.days_of_cover
  }))
}

export function customerMetrics(report: CustomerOverviewReport): ReportMetric[] {
  return [
    { label: 'Total customers', value: formatReportCount(report.total_customers) },
    { label: 'New (7 days)', value: formatReportCount(report.new_last_7_days) },
    { label: 'New (30 days)', value: formatReportCount(report.new_last_30_days) },
    { label: 'Total orders', value: formatReportCount(report.total_orders) },
    {
      label: 'Ordering customers',
      value: formatReportCount(report.ordering_customers),
      sub: `conversion ${report.conversion_rate ?? '—'}%`
    },
    {
      label: 'Repeat customers',
      value: formatReportCount(report.repeat_customers),
      sub: `repeat rate ${report.repeat_rate ?? '—'}%`
    },
    {
      label: 'Reachable customers',
      value: formatReportCount(report.reachable_customers),
      sub: `reachable rate ${report.reachable_rate ?? '—'}%`
    },
    {
      label: 'Valid phone',
      value: formatReportCount(report.valid_phone_customers),
      sub: `valid phone rate ${report.valid_phone_rate ?? '—'}%`
    },
    {
      label: 'Valid email',
      value: formatReportCount(report.valid_email_customers),
      sub: `valid email rate ${report.valid_email_rate ?? '—'}%`
    }
  ]
}

export function signupTrendPoints(report: CustomerSignupReport): SignupTrendPoint[] {
  return report.daily_trend.map(point => ({ date: point.date, count: point.count }))
}

// ── CSV (pure builder + one download helper) ────────────────────

/** RFC4180-style escaping: quotes doubled, values with separators quoted. */
export function csvEscape(value: CsvValue): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(headers: string[], rows: CsvRow[]): string {
  const lines = [headers.map(csvEscape).join(',')]
  rows.forEach(row => lines.push(row.map(csvEscape).join(',')))
  return `${lines.join('\r\n')}\r\n`
}

export interface ReportCsv {
  filename: string
  headers: string[]
  rows: CsvRow[]
}

interface CsvContext {
  salesPerformance: SalesPerformanceReport | null
  salesByCategory: SalesByCategoryReport | null
  salesByBrand: SalesByBrandReport | null
  topSelling: TopSellingProductsReport | null
  restockInsight: RestockInsightReport | null
  customerOverview: CustomerOverviewReport | null
  newCustomers: CustomerSignupReport | null
}

export function csvForReport(key: ReportKey, context: Partial<CsvContext>): ReportCsv | null {
  switch (key) {
    case 'salesPerformance': {
      const report = context.salesPerformance
      if (!report) return null
      return {
        filename: `sales-performance-${report.period.days}d`,
        headers: ['date', 'orders', 'revenue'],
        rows: report.daily_trend.map(point => [point.date, point.order_count, money2(point.revenue)])
      }
    }
    case 'salesByCategory': {
      const report = context.salesByCategory
      if (!report) return null
      return {
        filename: `sales-by-category-${report.period.days}d`,
        headers: ['category', 'sales_amount', 'units_sold', 'share_percent'],
        rows: groupShareRows(report.categories, report.total_sales).map(row => [
          row.name,
          row.salesAmount.toFixed(2),
          row.unitsSold,
          row.sharePercent
        ])
      }
    }
    case 'salesByBrand': {
      const report = context.salesByBrand
      if (!report) return null
      return {
        filename: `sales-by-brand-${report.period.days}d`,
        headers: ['brand', 'sales_amount', 'units_sold', 'share_percent'],
        rows: groupShareRows(report.brands, report.total_sales).map(row => [
          row.name,
          row.salesAmount.toFixed(2),
          row.unitsSold,
          row.sharePercent
        ])
      }
    }
    case 'topSelling': {
      const report = context.topSelling
      if (!report) return null
      return {
        filename: `top-selling-products-${report.period.days}d`,
        headers: ['product', 'slug', 'sold_units', 'order_count'],
        rows: report.products.map(product => [
          product.product_name,
          product.slug,
          product.sold_units,
          product.order_count
        ])
      }
    }
    case 'restockInsight': {
      const report = context.restockInsight
      if (!report) return null
      return {
        filename: `restock-insight-${report.period.days}d`,
        headers: ['product', 'slug', 'sold_units', 'current_stock', 'days_of_cover'],
        rows: restockRows(report).map(row => [
          row.productName,
          row.slug,
          row.soldUnits,
          row.currentStock,
          row.daysOfCover
        ])
      }
    }
    case 'customerOverview': {
      const report = context.customerOverview
      if (!report) return null
      return {
        filename: 'customers-overview',
        headers: ['metric', 'value'],
        rows: customerMetrics(report).map(metric => [metric.label, metric.value])
      }
    }
    case 'newCustomers': {
      const report = context.newCustomers
      if (!report) return null
      return {
        filename: `new-customers-${report.period.days}d`,
        headers: ['date', 'new_customers'],
        rows: signupTrendPoints(report).map(point => [point.date, point.count])
      }
    }
    default:
      return null
  }
}

/** Client-side CSV download; one file per report. */
export function downloadCsv(report: ReportCsv): void {
  const csv = toCsv(report.headers, report.rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${report.filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// ── Store ────────────────────────────────────────────────────────

function emptySection<T>(): ReportSection<T> {
  return { data: null, loading: false, error: null }
}

export const useReportsStore = defineStore('adminReports', () => {
  /** Shared reporting window in days (1–365). */
  const days = ref(30)

  const salesPerformance = ref<ReportSection<SalesPerformanceReport>>(emptySection())
  const salesByCategory = ref<ReportSection<SalesByCategoryReport>>(emptySection())
  const salesByBrand = ref<ReportSection<SalesByBrandReport>>(emptySection())
  const topSelling = ref<ReportSection<TopSellingProductsReport>>(emptySection())
  const restockInsight = ref<ReportSection<RestockInsightReport>>(emptySection())
  const customerOverview = ref<ReportSection<CustomerOverviewReport>>(emptySection())
  const newCustomers = ref<ReportSection<CustomerSignupReport>>(emptySection())

  const sections = {
    salesPerformance,
    salesByCategory,
    salesByBrand,
    topSelling,
    restockInsight,
    customerOverview,
    newCustomers
  } as const

  function clampDays(value: number): number {
    if (!Number.isFinite(value)) return 30
    return Math.min(365, Math.max(1, Math.round(value)))
  }

  async function loadSection<T>(
    section: Ref<ReportSection<T>>,
    loader: () => Promise<T>
  ): Promise<void> {
    section.value = { data: section.value.data, loading: true, error: null }
    try {
      section.value = { data: await loader(), loading: false, error: null }
    } catch (err) {
      section.value = {
        data: null,
        loading: false,
        error: formatApiError(err, 'Failed to load the report')
      }
    }
  }

  /** One report's loader; `range` is the shared window in days. */
  function loaderFor(key: ReportKey, range: number): { section: Ref<ReportSection<unknown>>; load: () => Promise<unknown> } {
    switch (key) {
      case 'salesPerformance':
        return {
          section: salesPerformance as Ref<ReportSection<unknown>>,
          load: () => salesApi.performanceReport({ days: range }).then(envelope => envelope.data)
        }
      case 'salesByCategory':
        return {
          section: salesByCategory as Ref<ReportSection<unknown>>,
          load: () => salesApi.salesByCategory(range).then(envelope => envelope.data)
        }
      case 'salesByBrand':
        return {
          section: salesByBrand as Ref<ReportSection<unknown>>,
          load: () => salesApi.salesByBrand(range).then(envelope => envelope.data)
        }
      case 'topSelling':
        return {
          section: topSelling as Ref<ReportSection<unknown>>,
          load: () => productsApi.topSelling(range).then(envelope => envelope.data)
        }
      case 'restockInsight':
        return {
          section: restockInsight as Ref<ReportSection<unknown>>,
          load: () => productsApi.restockInsight({ days: range }).then(envelope => envelope.data)
        }
      case 'customerOverview':
        return {
          section: customerOverview as Ref<ReportSection<unknown>>,
          load: () => customersApi.reportsOverview()
        }
      case 'newCustomers':
        return {
          section: newCustomers as Ref<ReportSection<unknown>>,
          load: () => customersApi.newCustomersReport(range).then(envelope => envelope.data)
        }
    }
  }

  /** Loads every report for the given window; per-report failures stay local. */
  async function fetchReports(range = days.value): Promise<void> {
    const windowDays = clampDays(range)
    days.value = windowDays

    await Promise.all(
      (Object.keys(sections) as ReportKey[]).map(key => {
        const { section, load } = loaderFor(key, windowDays)
        return loadSection(section, load)
      })
    )
  }

  /** Retries one failed report without touching the others. */
  async function retryReport(key: ReportKey): Promise<void> {
    const { section, load } = loaderFor(key, days.value)
    await loadSection(section, load)
  }

  function csvContext(): CsvContext {
    return {
      salesPerformance: salesPerformance.value.data,
      salesByCategory: salesByCategory.value.data,
      salesByBrand: salesByBrand.value.data,
      topSelling: topSelling.value.data,
      restockInsight: restockInsight.value.data,
      customerOverview: customerOverview.value.data,
      newCustomers: newCustomers.value.data
    }
  }

  /** Builds the CSV for one report and triggers the download. */
  function exportReport(key: ReportKey): boolean {
    const report = csvForReport(key, csvContext())
    if (!report || report.rows.length === 0) return false
    downloadCsv(report)
    return true
  }

  return {
    days,
    ...sections,
    fetchReports,
    retryReport,
    exportReport
  }
})
