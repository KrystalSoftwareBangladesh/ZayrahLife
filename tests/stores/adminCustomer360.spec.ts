import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { customersApi } from '@/api/customers'
import type {
  CustomerCart,
  CustomerProfileDetail,
  CustomerSummary,
  CustomerVerificationFlags
} from '@/api/types'
import { mapCustomerSummary, useCustomerStore } from '@/stores/admin/customerStore'
import { flushAll } from '../helpers'

vi.mock('@/api/customers', () => ({
  customersApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    getSummary: vi.fn(),
    getCart: vi.fn(),
    getWishlist: vi.fn(),
    getAddresses: vi.fn(),
    getVerification: vi.fn(),
    getPhoneVerificationHistory: vi.fn(),
    convertToStaff: vi.fn(),
    changePhone: vi.fn(),
    getSmsPreferences: vi.fn(),
    updateSmsPreferences: vi.fn(),
    reportsOverview: vi.fn(),
    newCustomersReport: vi.fn()
  }
}))

function customer(overrides: Partial<CustomerProfileDetail> = {}): CustomerProfileDetail {
  return {
    id: 5,
    user_id: 55,
    full_name: 'Rita Customer',
    first_name: 'Rita',
    middle_name: '',
    last_name: 'Customer',
    email: 'rita@example.com',
    phone: '+8801712345678',
    facebook_profile_url: null,
    customer_type: 'WEBSITE',
    notes: '',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    phone_verified: true,
    role: 'CUSTOMER',
    sms_marketing_opt_out: false,
    ...overrides
  }
}

function summary(overrides: Partial<CustomerSummary> = {}): CustomerSummary {
  return {
    customer_id: 5,
    net_ltv: '1250.50',
    average_order_value: '125.05',
    total_orders: 12,
    cancelled_orders: 1,
    delivered_orders: 9,
    returned_orders: 2,
    return_rate: '18.2',
    last_order: { id: 42, invoice_number: 'INV-42', sale_date: '2026-03-01', status: 'DELIVERED' },
    ...overrides
  }
}

function cart(overrides: Partial<CustomerCart> = {}): CustomerCart {
  return {
    id: 3,
    updated_at: '2026-03-01T10:00:00Z',
    items: [
      {
        id: 9,
        product: { id: 77, name: 'Kurta', slug: 'kurta', current_selling_price: '50.00', default_image: null },
        quantity: 2,
        unit_price: '50.00',
        line_total: '100.00',
        added_at: '2026-03-01T09:00:00Z'
      }
    ],
    total_quantity: 2,
    subtotal: '100.00',
    ...overrides
  }
}

function verification(overrides: Partial<CustomerVerificationFlags> = {}): CustomerVerificationFlags {
  return { customer_id: 5, email_verified: true, phone_verified: false, ...overrides }
}

function mockAllSections(): void {
  vi.mocked(customersApi.getById).mockResolvedValue(customer())
  vi.mocked(customersApi.getSummary).mockResolvedValue(summary())
  vi.mocked(customersApi.getCart).mockResolvedValue(cart())
  vi.mocked(customersApi.getWishlist).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: 21,
        product: { id: 88, name: 'Shawl', slug: 'shawl', current_selling_price: '80.00', default_image: null },
        added_at: '2026-03-01T08:00:00Z'
      }
    ]
  })
  vi.mocked(customersApi.getAddresses).mockResolvedValue([])
  vi.mocked(customersApi.getVerification).mockResolvedValue(verification())
  vi.mocked(customersApi.getPhoneVerificationHistory).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: 11,
        user: 55,
        phone: '+8801712345678',
        attempts: 0,
        expires_at: '2026-03-01T08:02:00Z',
        verified_at: '2026-03-01T08:01:00Z',
        created_at: '2026-03-01T08:00:00Z',
        status: 'VERIFIED'
      }
    ]
  })
}

describe('customer 360 summary mapping (issue #147)', () => {
  it('maps decimal strings to numbers and keeps null semantics', () => {
    const mapped = mapCustomerSummary(summary())

    expect(mapped.netLtv).toBe(1250.5)
    expect(mapped.averageOrderValue).toBe(125.05)
    expect(mapped.totalOrders).toBe(12)
    expect(mapped.cancelledOrders).toBe(1)
    expect(mapped.deliveredOrders).toBe(9)
    expect(mapped.returnedOrders).toBe(2)
    expect(mapped.returnRate).toBe(18.2)
    expect(mapped.lastOrder?.invoice_number).toBe('INV-42')
  })

  it('keeps null AOV / return rate and falls back to zero counts', () => {
    const mapped = mapCustomerSummary(
      summary({
        net_ltv: '',
        average_order_value: null,
        return_rate: null,
        total_orders: 0,
        cancelled_orders: undefined,
        delivered_orders: undefined,
        returned_orders: undefined,
        last_order: null
      })
    )

    expect(mapped.netLtv).toBe(0)
    expect(mapped.averageOrderValue).toBeNull()
    expect(mapped.returnRate).toBeNull()
    expect(mapped.totalOrders).toBe(0)
    expect(mapped.cancelledOrders).toBe(0)
    expect(mapped.deliveredOrders).toBe(0)
    expect(mapped.returnedOrders).toBe(0)
    expect(mapped.lastOrder).toBeNull()
  })

  it('rejects non-numeric decimal strings without throwing', () => {
    const mapped = mapCustomerSummary(summary({ net_ltv: 'oops', average_order_value: 'n/a' }))
    expect(mapped.netLtv).toBe(0)
    expect(mapped.averageOrderValue).toBeNull()
  })
})

describe('customer 360 store (issue #147)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockAllSections()
  })

  it('loads every tab and the phone history for the customer user', async () => {
    const store = useCustomerStore()
    await store.fetchCustomer360(5)

    expect(customersApi.getSummary).toHaveBeenCalledWith(5)
    expect(customersApi.getCart).toHaveBeenCalledWith(5)
    expect(customersApi.getWishlist).toHaveBeenCalledWith(5, { page: 1, page_size: 20 })
    expect(customersApi.getAddresses).toHaveBeenCalledWith(5)
    expect(customersApi.getVerification).toHaveBeenCalledWith(5)
    expect(customersApi.getPhoneVerificationHistory).toHaveBeenCalledWith(55, { page: 1, page_size: 20 })

    expect(store.summaryView?.netLtv).toBe(1250.5)
    expect(store.cart?.items).toHaveLength(1)
    expect(store.wishlist).toHaveLength(1)
    expect(store.verification?.phone_verified).toBe(false)
    expect(store.phoneVerifications[0].status).toBe('VERIFIED')
  })

  it('keeps per-tab error states when one endpoint fails', async () => {
    vi.mocked(customersApi.getSummary).mockRejectedValue({ message: 'boom', status: 500 })
    const store = useCustomerStore()
    await store.fetchCustomer360(5)

    expect(store.sectionErrors.summary).toBe('boom')
    expect(store.summary).toBeNull()
    // The other tabs still loaded.
    expect(store.sectionErrors.cart).toBeNull()
    expect(store.cart?.items).toHaveLength(1)
    expect(store.sectionErrors.verification).toBeNull()
    expect(store.sectionErrors['phone-history']).toBeNull()
  })

  it('toggles the SMS opt-out through the customer update', async () => {
    vi.mocked(customersApi.update).mockResolvedValue(customer({ sms_marketing_opt_out: true }))
    const store = useCustomerStore()

    await expect(store.toggleSmsOptOut(5, true)).resolves.toBe(true)
    expect(customersApi.update).toHaveBeenCalledWith(5, { sms_marketing_opt_out: true })
    expect(store.currentCustomer?.sms_marketing_opt_out).toBe(true)
  })

  it('changes the phone and refreshes the verification flags', async () => {
    vi.mocked(customersApi.changePhone).mockResolvedValue(customer({ phone: '+8801911111111' }))
    vi.mocked(customersApi.getVerification).mockResolvedValue(verification({ phone_verified: false }))
    const store = useCustomerStore()

    await expect(store.changeCustomerPhone(5, '+8801911111111')).resolves.toBe(true)
    expect(customersApi.changePhone).toHaveBeenCalledWith(5, { phone: '+8801911111111' })
    await flushAll()
    expect(store.currentCustomer?.phone).toBe('+8801911111111')
    expect(store.verification?.phone_verified).toBe(false)
    expect(customersApi.getVerification).toHaveBeenCalledWith(5)
  })

  it('converts to staff and stores the refreshed profile', async () => {
    vi.mocked(customersApi.convertToStaff).mockResolvedValue(customer({ role: 'STAFF' }))
    const store = useCustomerStore()

    await expect(store.convertCustomerToStaff(5)).resolves.toBe(true)
    expect(customersApi.convertToStaff).toHaveBeenCalledWith(5)
    expect(store.currentCustomer?.role).toBe('STAFF')
  })

  it('resets every 360 section', async () => {
    const store = useCustomerStore()
    await store.fetchCustomer360(5)
    store.resetCustomer360()

    expect(store.summary).toBeNull()
    expect(store.cart).toBeNull()
    expect(store.wishlist).toEqual([])
    expect(store.addresses).toEqual([])
    expect(store.verification).toBeNull()
    expect(store.phoneVerifications).toEqual([])
    expect(store.sectionErrors).toEqual({})
  })
})
