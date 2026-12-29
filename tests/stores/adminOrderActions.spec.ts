import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { salesApi } from '@/api/sales'
import type { SaleDetail, SaleList, SalePaymentMethod, SaleStatusesResponse } from '@/api/types'
import {
  isCashOnDeliveryMethod,
  isMarkPaidEligible,
  useOrderStore
} from '@/stores/admin/orderStore'
import { useAdminAuthStore } from '@/stores/admin/adminAuth'
import { ADMIN_GROUP_ID } from '@/composables/useAdminPermissions'
import type { AdminUserProfile } from '@/api/types'
import { flushAll } from '../helpers'

vi.mock('@/api/sales', () => ({
  salesApi: {
    getChannels: vi.fn(),
    getStatuses: vi.fn(),
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    replace: vi.fn(),
    delete: vi.fn(),
    markPaid: vi.fn(),
    downloadInvoice: vi.fn(),
    downloadPackingSlip: vi.fn(),
    countSummary: vi.fn(),
    pendingCount: vi.fn(),
    performanceReport: vi.fn(),
    salesByCategory: vi.fn(),
    salesByBrand: vi.fn(),
    recentOrders: vi.fn()
  }
}))

vi.mock('@/api/customers', () => ({
  customersApi: { list: vi.fn(), create: vi.fn() }
}))

vi.mock('@/api/paymentMethods', () => ({
  paymentMethodsApi: { list: vi.fn() }
}))

const codPaymentMethod: SalePaymentMethod = {
  id: 7,
  code: 'COD',
  name: 'Cash on Delivery',
  description: null,
  is_active: true,
  sort_order: 1,
  allow_account_override: false,
  default_account_id: 3,
  default_account: null
}

const statusesResponse: SaleStatusesResponse = {
  default: 'PENDING',
  statuses: [
    { value: 'PENDING', label: 'Pending' },
    { value: 'DELIVERED', label: 'Delivered' },
    { value: 'CANCELLED', label: 'Cancelled' }
  ],
  transitions: {
    PENDING: ['DELIVERED', 'CANCELLED'],
    DELIVERED: [],
    CANCELLED: []
  }
}

function saleRow(overrides: Partial<SaleList> = {}): SaleList {
  return {
    id: 42,
    customer: { id: 5, full_name: 'Rita Customer', email: 'rita@example.com' },
    payment_method: codPaymentMethod,
    payment_method_id: 7,
    sale_date: '2026-03-01',
    invoice_number: 'INV-42',
    status: 'DELIVERED',
    total_amount: '120.00',
    channel: 'Website',
    payment_status: 'UNPAID',
    created_at: '2026-03-01T10:00:00Z',
    ...overrides
  }
}

function saleDetail(overrides: Partial<SaleDetail> = {}): SaleDetail {
  return {
    id: 42,
    customer: { id: 5, full_name: 'Rita Customer', email: 'rita@example.com' },
    payment_method: codPaymentMethod,
    items: [],
    created_at: '2026-03-01T10:00:00Z',
    updated_at: '2026-03-02T10:00:00Z',
    sale_date: '2026-03-01',
    invoice_number: 'INV-42',
    status: 'DELIVERED',
    subtotal_amount: '100.00',
    discount_amount: '0.00',
    tax_amount: '20.00',
    total_amount: '120.00',
    notes: null,
    channel: 'Website',
    payment_status: 'UNPAID',
    ...overrides
  }
}

function grantPermission(permission: string | null): void {
  const auth = useAdminAuthStore()
  const profile: AdminUserProfile = {
    id: 1,
    full_name: 'Staff Member',
    first_name: 'Staff',
    middle_name: null,
    last_name: 'Member',
    email: 'staff@example.com',
    username: 'staff',
    groups: [ADMIN_GROUP_ID],
    permissions: permission ? [permission] : [],
    is_superadmin: false
  }
  auth.user = profile
}

async function loadStoreWithRow(row: Partial<SaleList> = {}): Promise<ReturnType<typeof useOrderStore>> {
  vi.mocked(salesApi.getStatuses).mockResolvedValue(statusesResponse)
  vi.mocked(salesApi.list).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [saleRow(row)]
  })
  const store = useOrderStore()
  await store.fetchOrders()
  return store
}

describe('mark-paid gating (issue #145)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('recognizes Cash on Delivery payment methods by code and name', () => {
    expect(isCashOnDeliveryMethod('COD', 'anything')).toBe(true)
    expect(isCashOnDeliveryMethod('cash_on_delivery', null)).toBe(true)
    expect(isCashOnDeliveryMethod('CASHONDELIVERY', null)).toBe(true)
    expect(isCashOnDeliveryMethod(null, 'Cash on Delivery')).toBe(true)
    expect(isCashOnDeliveryMethod('cod', null)).toBe(true)

    expect(isCashOnDeliveryMethod('bkash', 'bKash')).toBe(false)
    expect(isCashOnDeliveryMethod('cash', 'Cash')).toBe(false)
    expect(isCashOnDeliveryMethod(null, null)).toBe(false)
  })

  it('allows only DELIVERED + WEBSITE + COD + UNPAID with the collect permission', () => {
    const eligible = {
      status: 'DELIVERED',
      channel: 'Website',
      paymentStatus: 'UNPAID',
      paymentMethodCode: 'COD',
      paymentMethodName: 'Cash on Delivery',
      canCollectPayment: true
    }

    expect(isMarkPaidEligible(eligible)).toBe(true)
    // A row that predates payment tracking counts as unpaid.
    expect(isMarkPaidEligible({ ...eligible, paymentStatus: null })).toBe(true)

    expect(isMarkPaidEligible({ ...eligible, status: 'SHIPPED' })).toBe(false)
    expect(isMarkPaidEligible({ ...eligible, channel: 'Walk-in' })).toBe(false)
    expect(isMarkPaidEligible({ ...eligible, channel: 'Facebook' })).toBe(false)
    expect(isMarkPaidEligible({ ...eligible, paymentStatus: 'COLLECTED' })).toBe(false)
    expect(isMarkPaidEligible({ ...eligible, paymentMethodCode: 'bKash', paymentMethodName: 'bKash' })).toBe(false)
    expect(isMarkPaidEligible({ ...eligible, canCollectPayment: false })).toBe(false)
    // Status matching is separator/case tolerant like the backend map.
    expect(isMarkPaidEligible({ ...eligible, status: 'delivered' })).toBe(true)
    expect(isMarkPaidEligible({ ...eligible, channel: 'WEBSITE' })).toBe(true)
  })

  it('shows mark-paid only for eligible orders in the store', async () => {
    grantPermission('sale_api.collect_sale_payment')
    const store = await loadStoreWithRow()
    expect(store.canMarkOrderPaid('42')).toBe(true)
  })

  it('hides mark-paid for a non-website channel', async () => {
    grantPermission('sale_api.collect_sale_payment')
    const store = await loadStoreWithRow({ channel: 'Walk-in' })
    expect(store.canMarkOrderPaid('42')).toBe(false)
  })

  it('refuses without the collect_sale_payment permission and never calls the API', async () => {
    grantPermission('sale_api.view_sale')
    const store = await loadStoreWithRow()

    await expect(store.markOrderPaid('42')).resolves.toBe(false)
    expect(salesApi.markPaid).not.toHaveBeenCalled()
    expect(store.error).toContain('marked paid')
  })

  it('refuses orders outside the allowed state and never calls the API', async () => {
    grantPermission('sale_api.collect_sale_payment')
    const store = await loadStoreWithRow({ status: 'SHIPPED' })

    await expect(store.markOrderPaid('42')).resolves.toBe(false)
    expect(salesApi.markPaid).not.toHaveBeenCalled()
  })

  it('marks paid and refreshes the order from the returned sale', async () => {
    grantPermission('sale_api.collect_sale_payment')
    const store = await loadStoreWithRow()

    vi.mocked(salesApi.markPaid).mockResolvedValue(
      saleDetail({ payment_status: 'COLLECTED', collection_transaction: 99 })
    )

    await expect(store.markOrderPaid('42')).resolves.toBe(true)
    expect(salesApi.markPaid).toHaveBeenCalledWith('42')

    await flushAll()
    const order = store.getOrderById('42')
    expect(order?.paymentStatus).toBe('COLLECTED')
    expect(store.getSaleDetailById('42')?.collection_transaction).toBe(99)
    expect(store.canMarkOrderPaid('42')).toBe(false)
  })
})
