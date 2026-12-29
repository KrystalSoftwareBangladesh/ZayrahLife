import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { customersApi } from '@/api/customers'
import { productsApi } from '@/api/products'
import { salesApi } from '@/api/sales'
import {
  csvEscape,
  csvForReport,
  customerMetrics,
  formatReportCount,
  formatReportMoney,
  growthLabel,
  groupShareRows,
  performanceMetrics,
  reportPeriodLabel,
  restockRows,
  signupTrendPoints,
  toCsv,
  useReportsStore
} from '@/stores/admin/reportsStore'
import { apiError, flushAll } from '../helpers'
import type {
  CustomerOverviewReport,
  CustomerSignupReport,
  RestockInsightReport,
  ReportEnvelope,
  SalesByBrandReport,
  SalesByCategoryReport,
  SalesPerformanceReport,
  TopSellingProductsReport
} from '@/api/types'

vi.mock('@/api/sales', () => ({
  salesApi: {
    performanceReport: vi.fn(),
    salesByCategory: vi.fn(),
    salesByBrand: vi.fn()
  }
}))

vi.mock('@/api/products', () => ({
  productsApi: {
    topSelling: vi.fn(),
    restockInsight: vi.fn()
  }
}))

vi.mock('@/api/customers', () => ({
  customersApi: {
    reportsOverview: vi.fn(),
    newCustomersReport: vi.fn()
  }
}))

function envelope<T>(data: T): ReportEnvelope<T> {
  return { success: true, data }
}

function performance(overrides: Partial<SalesPerformanceReport> = {}): SalesPerformanceReport {
  return {
    period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
    overview: {
      total_orders: 12,
      total_revenue: '2400.50',
      average_order_value: '200.04',
      delivered_order_amount: '1200.00'
    },
    comparison: {
      previous_period_orders: 10,
      order_growth_percentage: 20,
      previous_period_revenue: '2000.00',
      revenue_growth_percentage: 20.025
    },
    daily_trend: [
      { date: '2026-12-28', order_count: 2, revenue: '300.00' },
      { date: '2026-12-29', order_count: 1, revenue: '100.50' }
    ],
    today_orders: 1,
    last_order: null,
    ...overrides
  }
}

function byCategory(): SalesByCategoryReport {
  return {
    period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
    total_sales: '1000.00',
    categories: [
      { id: 1, name: 'Clothing', slug: 'clothing', sales_amount: '750.00', units_sold: 7 },
      { id: 2, name: 'No category', slug: null, sales_amount: '250.00', units_sold: 3 }
    ]
  }
}

function byBrand(): SalesByBrandReport {
  return {
    period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
    total_sales: '500.00',
    brands: [{ id: 9, name: 'Zayrah', slug: 'zayrah', sales_amount: '500.00', units_sold: 5 }]
  }
}

function topSelling(): TopSellingProductsReport {
  return {
    period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
    products: [
      { product_name: 'Abaya', slug: 'abaya', default_image: null, sold_units: 9, order_count: 8 }
    ]
  }
}

function restockInsight(): RestockInsightReport {
  return {
    period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
    cover_days: 14,
    products: [
      { product_name: 'Abaya', slug: 'abaya', sold_units: 20, current_stock: 2, days_of_cover: 3 }
    ]
  }
}

function customerOverview(): CustomerOverviewReport {
  return {
    total_customers: 100,
    new_last_7_days: 4,
    new_last_30_days: 12,
    total_orders: 80,
    ordering_customers: 60,
    conversion_rate: '60.00',
    repeat_customers: 25,
    repeat_rate: '25.00',
    valid_phone_customers: 90,
    valid_phone_rate: '90.00',
    valid_email_customers: 70,
    valid_email_rate: '70.00',
    reachable_customers: 95,
    reachable_rate: '95.00'
  }
}

function newCustomers(): CustomerSignupReport {
  return {
    period: { days: 7, start_date: '2026-12-23', end_date: '2026-12-29' },
    daily_trend: [
      { date: '2026-12-28', count: 0 },
      { date: '2026-12-29', count: 3 }
    ]
  }
}

describe('report mapping helpers', () => {
  it('formats money, counts and growth for display', () => {
    expect(formatReportMoney('2400.5')).toBe('৳2,400.5')
    expect(formatReportMoney(0)).toBe('৳0')
    expect(formatReportMoney(null)).toBe('—')
    expect(formatReportMoney('not-a-number')).toBe('—')
    expect(formatReportCount(12345)).toBe('12,345')
    expect(growthLabel(20)).toBe('+20.0%')
    expect(growthLabel(-2.35)).toBe('-2.4%')
    expect(growthLabel(null)).toBe('—')
  })

  it('labels the report period with both dates and the window', () => {
    expect(reportPeriodLabel({ days: 30, start_date: '2026-11-30', end_date: '2026-12-29' })).toBe(
      '30 Nov 2026 – 29 Dec 2026 · 30 days'
    )
  })

  it('maps the performance report into metric cards', () => {
    const metrics = performanceMetrics(performance())
    expect(metrics.map(metric => metric.label)).toEqual([
      'Orders',
      'Revenue',
      'Average order value',
      'Delivered order amount',
      'Orders today'
    ])
    expect(metrics[0].value).toBe('12')
    expect(metrics[0].trend).toBe(20)
    expect(metrics[1].value).toBe('৳2,400.5')
    expect(metrics[2].value).toBe('৳200.04')
  })

  it('computes group share rows against the report total', () => {
    const rows = groupShareRows(byCategory().categories, '1000.00')
    expect(rows).toEqual([
      { id: 1, name: 'Clothing', salesAmount: 750, unitsSold: 7, sharePercent: 75 },
      { id: 2, name: 'No category', salesAmount: 250, unitsSold: 3, sharePercent: 25 }
    ])
  })

  it('keeps zero totals at 0% share instead of dividing by zero', () => {
    const rows = groupShareRows([{ id: 1, name: 'A', slug: 'a', sales_amount: '0', units_sold: 0 }], 0)
    expect(rows[0].sharePercent).toBe(0)
  })

  it('maps restock insight and signup trends', () => {
    expect(restockRows(restockInsight())).toEqual([
      { productName: 'Abaya', slug: 'abaya', soldUnits: 20, currentStock: 2, daysOfCover: 3 }
    ])
    expect(signupTrendPoints(newCustomers())).toEqual([
      { date: '2026-12-28', count: 0 },
      { date: '2026-12-29', count: 3 }
    ])
  })

  it('maps the customer overview into metric cards with rate subtitles', () => {
    const metrics = customerMetrics(customerOverview())
    const ordering = metrics.find(metric => metric.label === 'Ordering customers')
    expect(ordering?.value).toBe('60')
    expect(ordering?.sub).toBe('conversion 60.00%')
  })
})

describe('report CSV export', () => {
  it('escapes quotes, commas and newlines per RFC4180', () => {
    expect(csvEscape('plain')).toBe('plain')
    expect(csvEscape('a,b')).toBe('"a,b"')
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""')
    expect(csvEscape('line\nbreak')).toBe('"line\nbreak"')
    expect(csvEscape(null)).toBe('')
  })

  it('serializes headers and rows with CRLF line endings', () => {
    expect(toCsv(['a', 'b'], [[1, 'x,y']])).toBe('a,b\r\n1,"x,y"\r\n')
  })

  it('builds a CSV per report with stable columns', () => {
    const context = {
      salesPerformance: performance(),
      salesByCategory: byCategory(),
      salesByBrand: byBrand(),
      topSelling: topSelling(),
      restockInsight: restockInsight(),
      customerOverview: customerOverview(),
      newCustomers: newCustomers()
    }

    expect(csvForReport('salesPerformance', context)).toEqual({
      filename: 'sales-performance-30d',
      headers: ['date', 'orders', 'revenue'],
      rows: [
        ['2026-12-28', 2, '300.00'],
        ['2026-12-29', 1, '100.50']
      ]
    })

    expect(csvForReport('salesByCategory', context)?.rows).toEqual([
      ['Clothing', '750.00', 7, 75],
      ['No category', '250.00', 3, 25]
    ])

    expect(csvForReport('salesByBrand', context)?.filename).toBe('sales-by-brand-30d')
    expect(csvForReport('topSelling', context)?.rows).toEqual([['Abaya', 'abaya', 9, 8]])
    expect(csvForReport('restockInsight', context)?.rows).toEqual([['Abaya', 'abaya', 20, 2, 3]])
    expect(csvForReport('customerOverview', context)?.headers).toEqual(['metric', 'value'])
    expect(csvForReport('newCustomers', context)?.rows).toEqual([
      ['2026-12-28', 0],
      ['2026-12-29', 3]
    ])
  })

  it('returns null when the report has no data yet', () => {
    expect(csvForReport('salesPerformance', {})).toBeNull()
  })
})

describe('reports store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function mockAllReports(): void {
    vi.mocked(salesApi.performanceReport).mockResolvedValue(envelope(performance()))
    vi.mocked(salesApi.salesByCategory).mockResolvedValue(envelope(byCategory()))
    vi.mocked(salesApi.salesByBrand).mockResolvedValue(envelope(byBrand()))
    vi.mocked(productsApi.topSelling).mockResolvedValue(envelope(topSelling()))
    vi.mocked(productsApi.restockInsight).mockResolvedValue(envelope(restockInsight()))
    vi.mocked(customersApi.reportsOverview).mockResolvedValue(customerOverview())
    vi.mocked(customersApi.newCustomersReport).mockResolvedValue(envelope(newCustomers()))
  }

  it('loads every report for one shared window', async () => {
    mockAllReports()
    const store = useReportsStore()

    await store.fetchReports(7)

    expect(store.days).toBe(7)
    expect(salesApi.performanceReport).toHaveBeenCalledWith({ days: 7 })
    expect(salesApi.salesByCategory).toHaveBeenCalledWith(7)
    expect(salesApi.salesByBrand).toHaveBeenCalledWith(7)
    expect(productsApi.topSelling).toHaveBeenCalledWith(7)
    expect(productsApi.restockInsight).toHaveBeenCalledWith({ days: 7 })
    expect(customersApi.newCustomersReport).toHaveBeenCalledWith(7)
    expect(store.salesPerformance.data?.overview.total_orders).toBe(12)
    expect(store.customerOverview.data?.total_customers).toBe(100)
  })

  it('clamps the window to the documented 1–365 range', async () => {
    mockAllReports()
    const store = useReportsStore()

    await store.fetchReports(900)
    expect(store.days).toBe(365)

    await store.fetchReports(0)
    expect(store.days).toBe(1)
  })

  it('keeps one failed report local and retryable', async () => {
    mockAllReports()
    vi.mocked(salesApi.salesByBrand).mockRejectedValue(apiError('Boom'))
    const store = useReportsStore()

    await store.fetchReports(30)

    expect(store.salesByBrand.error).toBe('Boom')
    expect(store.salesByBrand.data).toBeNull()
    expect(store.salesByCategory.data).not.toBeNull()

    vi.mocked(salesApi.salesByBrand).mockResolvedValue(envelope(byBrand()))
    await store.retryReport('salesByBrand')
    await flushAll()

    expect(store.salesByBrand.error).toBeNull()
    expect(store.salesByBrand.data?.brands).toHaveLength(1)
  })
})
