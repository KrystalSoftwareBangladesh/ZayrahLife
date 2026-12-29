import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { salesApi } from '@/api/sales'
import { productsApi } from '@/api/products'
import { customersApi } from '@/api/customers'
import { useAdminDashboardStore } from '@/stores/admin/dashboardStore'
import { apiError } from '../helpers'
import type {
  CustomerOverviewReport,
  CustomerSignupReport,
  ProductOverviewReport,
  RecentOrderSummary,
  ReportEnvelope,
  RestockInsightReport,
  SaleCountSummary,
  SalePendingCount,
  SalesByBrandReport,
  SalesByCategoryReport,
  SalesPerformanceReport,
  TopSellingProductsReport
} from '@/api/types'

vi.mock('@/api/sales', () => ({
  salesApi: {
    countSummary: vi.fn(),
    pendingCount: vi.fn(),
    performanceReport: vi.fn(),
    salesByCategory: vi.fn(),
    salesByBrand: vi.fn(),
    recentOrders: vi.fn()
  }
}))

vi.mock('@/api/products', () => ({
  productsApi: {
    topSelling: vi.fn(),
    reportsOverview: vi.fn(),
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

function performanceReport(): SalesPerformanceReport {
  return {
    period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
    overview: {
      total_orders: 12,
      total_revenue: '24500.50',
      average_order_value: '2041.71',
      delivered_order_amount: '12000.00'
    },
    comparison: {
      previous_period_orders: 10,
      order_growth_percentage: 20,
      previous_period_revenue: '20000.00',
      revenue_growth_percentage: 22.5
    },
    daily_trend: [
      { date: '2026-12-28', order_count: 1, revenue: '100.00' },
      { date: '2026-12-29', order_count: 3, revenue: '500.50' }
    ],
    today_orders: 3,
    last_order: {
      id: 7,
      customer_name: 'Rafi Khan',
      customer_email: 'rafi@example.com',
      sale_date: '2026-12-29',
      created_at: '2026-12-29T10:00:00Z',
      total_amount: '500.50'
    }
  }
}

function salesByCategory(): SalesByCategoryReport {
  return {
    period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
    total_sales: '1000.00',
    categories: [
      { id: 1, name: 'Skincare', slug: 'skincare', sales_amount: '700.00', units_sold: 7 },
      { id: 2, name: 'Haircare', slug: 'haircare', sales_amount: '300.00', units_sold: 3 }
    ]
  }
}

function salesByBrand(): SalesByBrandReport {
  return {
    period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
    total_sales: '500.00',
    brands: [
      { id: null, name: 'Unbranded', slug: null, sales_amount: '500.00', units_sold: 5 }
    ]
  }
}

function productOverview(): ProductOverviewReport {
  return {
    total: 40,
    new_last_30_days: 4,
    available: 35,
    out_of_stock: 3,
    upcoming: 1,
    zero_price: 2,
    needs_attention: 5,
    no_image: 4,
    no_category: 0,
    no_brand: 1,
    no_warranty: 0,
    pending_reviews: null,
    unanswered_questions: null,
    best_seller_30d: null
  }
}

function restockInsight(): RestockInsightReport {
  return {
    period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
    cover_days: 7,
    products: [
      { product_name: 'Vitamin C Serum', slug: 'vitamin-c-serum', sold_units: 30, current_stock: 2, days_of_cover: 2 },
      { product_name: 'Aloe Gel', slug: 'aloe-gel', sold_units: 12, current_stock: 9, days_of_cover: 6 }
    ]
  }
}

function customerOverview(): CustomerOverviewReport {
  return {
    total_customers: 120,
    new_last_7_days: 5,
    new_last_30_days: 20,
    total_orders: 80,
    ordering_customers: 60,
    conversion_rate: '50.0',
    repeat_customers: 15,
    repeat_rate: '25.0',
    valid_phone_customers: 100,
    valid_phone_rate: '83.3',
    valid_email_customers: 110,
    valid_email_rate: '91.7',
    reachable_customers: 115,
    reachable_rate: '95.8'
  }
}

function stubAllApis(): void {
  vi.mocked(salesApi.performanceReport).mockResolvedValue(envelope(performanceReport()))
  vi.mocked(salesApi.countSummary).mockResolvedValue(
    envelope<SaleCountSummary>({ PENDING: 4, DELIVERED: 8, CANCELLED: 1 })
  )
  vi.mocked(salesApi.pendingCount).mockResolvedValue(envelope<SalePendingCount>({ pending_orders: 4 }))
  vi.mocked(salesApi.recentOrders).mockResolvedValue(
    envelope<RecentOrderSummary[]>([
      {
        invoice_number: 'INV-1',
        customer_name: 'Rafi Khan',
        items: [{ id: 9, slug: 'vitamin-c-serum', name: 'Vitamin C Serum' }],
        status: 'PENDING',
        total: '500.50'
      }
    ])
  )
  vi.mocked(salesApi.salesByCategory).mockResolvedValue(envelope(salesByCategory()))
  vi.mocked(salesApi.salesByBrand).mockResolvedValue(envelope(salesByBrand()))
  vi.mocked(productsApi.topSelling).mockResolvedValue(
    envelope<TopSellingProductsReport>({
      period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
      products: [
        {
          product_name: 'Vitamin C Serum',
          slug: 'vitamin-c-serum',
          default_image: 'https://cdn.example.com/serum.jpg',
          sold_units: 30,
          order_count: 25
        }
      ]
    })
  )
  vi.mocked(productsApi.reportsOverview).mockResolvedValue(productOverview())
  vi.mocked(productsApi.restockInsight).mockResolvedValue(envelope(restockInsight()))
  vi.mocked(customersApi.reportsOverview).mockResolvedValue(customerOverview())
  vi.mocked(customersApi.newCustomersReport).mockResolvedValue(
    envelope<CustomerSignupReport>({
      period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
      daily_trend: [
        { date: '2026-12-28', count: 0 },
        { date: '2026-12-29', count: 2 }
      ]
    })
  )
}

describe('admin dashboard store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    stubAllApis()
  })

  it('loads every report panel in parallel on fetchAll', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(salesApi.performanceReport).toHaveBeenCalledWith({ days: 90 })
    expect(salesApi.countSummary).toHaveBeenCalledTimes(1)
    expect(salesApi.pendingCount).toHaveBeenCalledTimes(1)
    expect(salesApi.recentOrders).toHaveBeenCalledTimes(1)
    expect(salesApi.salesByCategory).toHaveBeenCalledWith(90)
    expect(salesApi.salesByBrand).toHaveBeenCalledWith(90)
    expect(productsApi.topSelling).toHaveBeenCalledWith(90)
    expect(productsApi.reportsOverview).toHaveBeenCalledTimes(1)
    expect(productsApi.restockInsight).toHaveBeenCalledWith({ days: 90 })
    expect(customersApi.reportsOverview).toHaveBeenCalledTimes(1)
    expect(customersApi.newCustomersReport).toHaveBeenCalledWith(90)
    expect(store.performance.error).toBeNull()
    expect(store.recentOrders.loading).toBe(false)
  })

  it('maps the performance report into KPI cards with numeric money values', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    const kpis = store.kpis
    const totalOrders = kpis.find(kpi => kpi.id === 'total-orders')
    const totalRevenue = kpis.find(kpi => kpi.id === 'total-revenue')
    const pendingOrders = kpis.find(kpi => kpi.id === 'pending-orders')
    const todayOrders = kpis.find(kpi => kpi.id === 'today-orders')

    // Decimal strings are normalised to numbers, never displayed raw.
    expect(totalOrders?.value).toBe(12)
    expect(totalRevenue?.value).toBe(24500.5)
    expect(totalRevenue?.format).toBe('money')
    expect(pendingOrders?.value).toBe(4)
    expect(todayOrders?.value).toBe(3)
  })

  it('maps growth percentages, keeping a null baseline honest', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(store.growthStats).toEqual([
      { id: 'orders', title: 'Orders', growth: 20, previous: 10, previousFormat: 'count' },
      { id: 'revenue', title: 'Revenue', growth: 22.5, previous: 20000, previousFormat: 'money' }
    ])

    vi.mocked(salesApi.performanceReport).mockResolvedValue(
      envelope({
        ...performanceReport(),
        comparison: {
          previous_period_orders: 0,
          order_growth_percentage: null,
          previous_period_revenue: '0.00',
          revenue_growth_percentage: null
        }
      })
    )
    await store.fetchAll()
    expect(store.growthStats.every(stat => stat.growth === null)).toBe(true)
  })

  it('maps the daily trend into chart points with numeric revenue', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    const chart = store.trendChart
    expect(chart?.points).toEqual([
      { date: '2026-12-28', label: '12-28', revenue: 100, orders: 1 },
      { date: '2026-12-29', label: '12-29', revenue: 500.5, orders: 3 }
    ])
    expect(chart?.maxRevenue).toBe(500.5)
    expect(chart?.maxOrders).toBe(3)
    expect(chart?.totalRevenue).toBe(24500.5)
    expect(store.periodLabel).toBe('2026-10-01 – 2026-12-29')
  })

  it('maps category/brand rows into sorted bars with share percentages', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(store.categoryBars).toEqual([
      { key: 'skincare', label: 'Skincare', value: 700, unitsSold: 7, share: 70 },
      { key: 'haircare', label: 'Haircare', value: 300, unitsSold: 3, share: 30 }
    ])
    // A row without a slug still gets a stable key.
    expect(store.brandBars).toEqual([
      { key: 'row-Unbranded', label: 'Unbranded', value: 500, unitsSold: 5, share: 100 }
    ])
  })

  it('maps the status summary into labelled rows, sorted by count', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(store.statusCounts).toEqual([
      { status: 'DELIVERED', label: 'Delivered', count: 8 },
      { status: 'PENDING', label: 'Pending', count: 4 },
      { status: 'CANCELLED', label: 'Cancelled', count: 1 }
    ])
  })

  it('maps recent orders with status labels and numeric totals', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(store.recentOrderRows).toEqual([
      {
        invoiceNumber: 'INV-1',
        customerName: 'Rafi Khan',
        itemNames: ['Vitamin C Serum'],
        status: 'PENDING',
        statusLabel: 'Pending',
        total: 500.5
      }
    ])
  })

  it('builds the attention panel from restock insight and catalog gaps only when non-zero', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()

    const ids = store.attentionItems.map(item => item.id)
    expect(ids).toContain('restock-vitamin-c-serum')
    expect(ids).toContain('gap-out-of-stock')
    expect(ids).toContain('gap-zero-price')
    // `no_category` and `no_warranty` are zero in the fixture: not actions.
    expect(ids).not.toContain('gap-no-category')
    expect(ids).not.toContain('gap-no-warranty')

    const urgent = store.attentionItems.find(item => item.id === 'restock-vitamin-c-serum')
    expect(urgent?.severity).toBe('danger')
    const soon = store.attentionItems.find(item => item.id === 'restock-aloe-gel')
    expect(soon?.severity).toBe('warning')
  })

  it('isolates a failing panel without blanking the others', async () => {
    vi.mocked(salesApi.recentOrders).mockRejectedValue(apiError('Server exploded', null, 500))
    vi.mocked(customersApi.reportsOverview).mockRejectedValue(apiError('Forbidden', null, 403))

    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(store.recentOrders.error).toBe('Server exploded')
    expect(store.recentOrders.data).toBeNull()
    expect(store.customerOverview.error).toBe('Forbidden')
    expect(store.performance.error).toBeNull()
    expect(store.kpis.length).toBeGreaterThan(0)
    expect(store.recentOrderRows).toEqual([])
  })

  it('reloads only the period-scoped panels when the period changes', async () => {
    const store = useAdminDashboardStore()
    await store.fetchAll()
    vi.mocked(salesApi.performanceReport).mockClear()

    await store.setDays(30)

    expect(store.days).toBe(30)
    expect(salesApi.performanceReport).toHaveBeenCalledWith({ days: 30 })
    expect(salesApi.salesByCategory).toHaveBeenLastCalledWith(30)
    expect(customersApi.newCustomersReport).toHaveBeenLastCalledWith(30)
    // Panels without a period are not refetched.
    expect(salesApi.pendingCount).toHaveBeenCalledTimes(1)
    expect(productsApi.reportsOverview).toHaveBeenCalledTimes(1)
  })

  it('keeps empty reports as empty view models, not placeholders', async () => {
    vi.mocked(salesApi.salesByCategory).mockResolvedValue(
      envelope<SalesByCategoryReport>({
        period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
        total_sales: '0.00',
        categories: []
      })
    )
    vi.mocked(productsApi.restockInsight).mockResolvedValue(
      envelope<RestockInsightReport>({
        period: { days: 90, start_date: '2026-10-01', end_date: '2026-12-29' },
        cover_days: 7,
        products: []
      })
    )

    const store = useAdminDashboardStore()
    await store.fetchAll()

    expect(store.categoryBars).toEqual([])
    expect(store.attentionItems.every(item => !item.id.startsWith('restock-'))).toBe(true)
  })
})
