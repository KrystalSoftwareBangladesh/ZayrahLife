import { describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { salesApi } from '@/api/sales'
import type { SaleList } from '@/api/types'
import {
  buildOrdersCsv,
  toSaleListParams,
  useOrderStore,
  type AdminOrder
} from '@/stores/admin/orderStore'

vi.mock('@/api/sales', () => ({
  salesApi: {
    getStatuses: vi.fn(),
    list: vi.fn(),
    markPaid: vi.fn(),
    downloadInvoice: vi.fn(),
    downloadPackingSlip: vi.fn()
  }
}))

vi.mock('@/api/customers', () => ({
  customersApi: { list: vi.fn(), create: vi.fn() }
}))

vi.mock('@/api/paymentMethods', () => ({
  paymentMethodsApi: { list: vi.fn() }
}))

function saleRow(overrides: Partial<SaleList> = {}): SaleList {
  return {
    id: 42,
    customer: { id: 5, full_name: 'Rita, "R"', email: 'rita@example.com' },
    sale_date: '2026-03-01',
    invoice_number: 'INV-42',
    status: 'DELIVERED',
    total_amount: '120.00',
    channel: 'Website',
    payment_status: 'COLLECTED',
    created_at: '2026-03-01T10:00:00Z',
    ...overrides
  }
}

function orderRow(overrides: Partial<AdminOrder> = {}): AdminOrder {
  return {
    id: '42',
    apiId: '42',
    invoiceNumber: 'INV-42',
    saleDate: '2026-03-01',
    customerId: 5,
    customerName: 'Rita, "R"',
    customerEmail: 'rita@example.com',
    items: [],
    subtotal: 100,
    shipping: 0,
    tax: 20,
    total: 120,
    status: 'DELIVERED',
    paymentMethodId: null,
    paymentMethodConfig: null,
    accountId: null,
    account: null,
    accountingTransaction: null,
    returnTransaction: null,
    notes: null,
    channel: 'Website',
    paymentMethod: 'Cash on Delivery',
    paymentMethodCode: 'COD',
    paymentStatus: 'COLLECTED',
    shippingAddress: '-',
    createdAt: '2026-03-01T10:00:00Z',
    updatedAt: '2026-03-01T10:00:00Z',
    isLocalOnly: false,
    ...overrides
  }
}

describe('orders list filters (issue #152)', () => {
  it('maps UI filters onto the sales list params, skipping empties', () => {
    expect(toSaleListParams()).toEqual({})
    expect(toSaleListParams({
      search: 'INV',
      status: 'DELIVERED',
      channel: 'Website',
      customer: 5,
      start_date: '2026-03-01',
      end_date: '2026-03-31'
    })).toEqual({
      search: 'INV',
      status: 'DELIVERED',
      channel: 'Website',
      customer: 5,
      start_date: '2026-03-01',
      end_date: '2026-03-31'
    })
    expect(toSaleListParams({ search: '', status: '', channel: '', customer: null })).toEqual({})
  })

  it('round-trips the filters to GET /api/v1/sales/', async () => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(salesApi.getStatuses).mockResolvedValue({
      default: 'PENDING',
      statuses: [{ value: 'PENDING', label: 'Pending' }],
      transitions: {}
    })
    vi.mocked(salesApi.list).mockResolvedValue({ count: 1, next: null, previous: null, results: [saleRow()] })

    const store = useOrderStore()
    await store.fetchOrders({ status: 'DELIVERED', channel: 'Website', start_date: '2026-03-01', end_date: '2026-03-31' })

    expect(salesApi.list).toHaveBeenCalledWith({
      page: 1,
      page_size: 100,
      ordering: '-sale_date',
      status: 'DELIVERED',
      channel: 'Website',
      start_date: '2026-03-01',
      end_date: '2026-03-31'
    })
    expect(store.orders).toHaveLength(1)
  })
})

describe('orders CSV export (issue #152)', () => {
  it('renders one row per order with escaped cells', () => {
    const csv = buildOrdersCsv([orderRow()])

    const lines = csv.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain('Order ID')
    expect(lines[0]).toContain('Total')
    // Quotes and commas in names are CSV-escaped.
    expect(lines[1]).toContain('"Rita, ""R"""')
    expect(lines[1]).toContain('INV-42')
    expect(lines[1]).toContain('120.00')
    expect(lines[1]).toContain('COLLECTED')
    expect(lines[1]).toContain('2026-03-01')
  })

  it('exports only the rows of the current filtered view', () => {
    const rows = [orderRow(), orderRow({ id: '43', apiId: '43', status: 'PENDING', paymentStatus: 'UNPAID' })]
    const deliveredOnly = rows.filter(order => order.status === 'DELIVERED')
    const csv = buildOrdersCsv(deliveredOnly)

    expect(csv.split('\n')).toHaveLength(2)
    expect(csv).toContain('INV-42')
  })

  it('handles empty views and missing optional fields', () => {
    expect(buildOrdersCsv([])).toBe('Order ID,Invoice #,Customer,Email,Channel,Status,Payment Method,Payment Status,Account,Items,Subtotal,Shipping,Tax,Total,Sale Date')
    const csv = buildOrdersCsv([orderRow({ invoiceNumber: null, paymentStatus: null, account: null })])
    expect(csv.split('\n')).toHaveLength(2)
  })
})
