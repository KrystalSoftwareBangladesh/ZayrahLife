import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { customersApi } from '@/api/customers'
import type { 
  CustomerProfileList, 
  CustomerProfileDetail, 
  CustomerCreateRequest,
  CustomerUpdateRequest,
  CustomerListParams,
  CustomerAddress,
  CustomerCart,
  CustomerSummary,
  CustomerVerificationFlags,
  CustomerWishlistItem,
  PhoneVerificationRecord,
  ApiError 
} from '@/api/types'

// ── Customer 360 summary mapping (issue #147) ────────────────

/** UI-ready form of `CustomerSummary` for the summary cards. */
export interface CustomerSummaryView {
  /** Net lifetime value in money units (0 when the API answers null/blank). */
  netLtv: number
  /** Average order value; `null` when there is no completed order. */
  averageOrderValue: number | null
  totalOrders: number
  cancelledOrders: number
  deliveredOrders: number
  returnedOrders: number
  /** Return rate in %; `null` when there is no delivered/returned base. */
  returnRate: number | null
  lastOrder: CustomerSummary['last_order']
}

function toAmount(value: string | null | undefined): number | null {
  if (value == null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * Maps the decimal strings of `GET /api/v1/customers/{id}/summary/` into
 * numbers the cards can render, keeping `null` semantics for AOV and the
 * return rate (both are nullable on the backend).
 */
export function mapCustomerSummary(raw: CustomerSummary): CustomerSummaryView {
  return {
    netLtv: toAmount(raw.net_ltv) ?? 0,
    averageOrderValue: toAmount(raw.average_order_value),
    totalOrders: raw.total_orders ?? 0,
    cancelledOrders: raw.cancelled_orders ?? 0,
    deliveredOrders: raw.delivered_orders ?? 0,
    returnedOrders: raw.returned_orders ?? 0,
    returnRate: toAmount(raw.return_rate),
    lastOrder: raw.last_order ?? null
  }
}
// ── End customer 360 summary mapping (issue #147) ─────────────

export const useCustomerStore = defineStore('adminCustomers', () => {
  const customers = ref<CustomerProfileList[]>([])
  const currentCustomer = ref<CustomerProfileDetail | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })

  // ── Customer 360 (issue #147) ─────────────────────────────────
  const summary = ref<CustomerSummary | null>(null)
  const cart = ref<CustomerCart | null>(null)
  const wishlist = ref<CustomerWishlistItem[]>([])
  const wishlistPagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false
  })
  const addresses = ref<CustomerAddress[]>([])
  const verification = ref<CustomerVerificationFlags | null>(null)
  const phoneVerifications = ref<PhoneVerificationRecord[]>([])
  /** Per-tab loading flags (summary/cart/wishlist/addresses/verification/phone-history). */
  const sectionLoading = ref<Record<string, boolean>>({})
  /** Per-tab error messages; `null` = loaded fine. */
  const sectionErrors = ref<Record<string, string | null>>({})

  const summaryView = computed<CustomerSummaryView | null>(() =>
    summary.value ? mapCustomerSummary(summary.value) : null
  )

  const totalCustomers = computed(() => pagination.value.count)
  const activeCustomers = computed(() => customers.value)

  async function fetchCustomers(params: CustomerListParams = {}): Promise<void> {
    loading.value = true
    error.value = null

    try {
      const response = await customersApi.list({
        page: params.page || pagination.value.page,
        page_size: params.page_size || pagination.value.pageSize,
        ...params
      })
      
      customers.value = response.results
      pagination.value = {
        count: response.count,
        page: params.page || pagination.value.page,
        pageSize: params.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch customers'
      customers.value = []
    } finally {
      loading.value = false
    }
  }

  async function getCustomerById(id: number): Promise<CustomerProfileDetail | null> {
    loading.value = true
    error.value = null

    try {
      const customer = await customersApi.getById(id)
      currentCustomer.value = customer
      return customer
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch customer'
      return null
    } finally {
      loading.value = false
    }
  }

  async function createCustomer(data: CustomerCreateRequest): Promise<CustomerProfileDetail | null> {
    loading.value = true
    error.value = null

    try {
      const newCustomer = await customersApi.create(data)
      await fetchCustomers()
      return newCustomer
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to create customer'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateCustomer(id: number, data: CustomerUpdateRequest): Promise<CustomerProfileDetail | null> {
    loading.value = true
    error.value = null

    try {
      const updated = await customersApi.update(id, data)
      currentCustomer.value = updated
      
      const index = customers.value.findIndex(c => c.id === id)
      if (index !== -1) {
        customers.value[index] = {
          ...customers.value[index],
          ...updated
        }
      }
      
      return updated
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update customer'
      return null
    } finally {
      loading.value = false
    }
  }

  async function deleteCustomer(id: number): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await customersApi.delete(id)
      customers.value = customers.value.filter(c => c.id !== id)
      if (currentCustomer.value?.id === id) {
        currentCustomer.value = null
      }
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete customer'
      return false
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    pagination.value.page = page
    fetchCustomers({ page })
  }

  // ── Customer 360 (issue #147) ─────────────────────────────────

  /** Runs one tab loader with per-tab loading/error bookkeeping. */
  async function runSection(key: string, loader: () => Promise<void>): Promise<void> {
    sectionLoading.value = { ...sectionLoading.value, [key]: true }
    sectionErrors.value = { ...sectionErrors.value, [key]: null }
    try {
      await loader()
    } catch (err) {
      const apiError = err as ApiError
      sectionErrors.value = {
        ...sectionErrors.value,
        [key]: apiError.message || `Failed to load ${key.replace(/-/g, ' ')}`
      }
    } finally {
      sectionLoading.value = { ...sectionLoading.value, [key]: false }
    }
  }

  async function fetchCustomerSummary(id: number): Promise<void> {
    await runSection('summary', async () => {
      summary.value = await customersApi.getSummary(id)
    })
  }

  async function fetchCustomerCart(id: number): Promise<void> {
    await runSection('cart', async () => {
      cart.value = await customersApi.getCart(id)
    })
  }

  async function fetchCustomerWishlist(id: number, page = 1, append = false): Promise<void> {
    await runSection('wishlist', async () => {
      const response = await customersApi.getWishlist(id, { page, page_size: 20 })
      wishlist.value = append ? [...wishlist.value, ...response.results] : response.results
      wishlistPagination.value = {
        count: response.count,
        page,
        pageSize: 20,
        hasNext: !!response.next
      }
    })
  }

  async function fetchCustomerAddresses(id: number): Promise<void> {
    await runSection('addresses', async () => {
      addresses.value = await customersApi.getAddresses(id)
    })
  }

  async function fetchCustomerVerification(id: number): Promise<void> {
    await runSection('verification', async () => {
      verification.value = await customersApi.getVerification(id)
    })
  }

  async function fetchPhoneVerificationHistory(userId: number): Promise<void> {
    await runSection('phone-history', async () => {
      const response = await customersApi.getPhoneVerificationHistory(userId, { page: 1, page_size: 20 })
      phoneVerifications.value = response.results
    })
  }

  /**
   * Loads every customer-360 tab. Each tab keeps its own loading/error
   * state, so one failing endpoint never blanks the others.
   */
  async function fetchCustomer360(id: number): Promise<void> {
    if (currentCustomer.value?.id !== id) {
      await getCustomerById(id)
    }

    const userId = currentCustomer.value?.user_id
    await Promise.all([
      fetchCustomerSummary(id),
      fetchCustomerCart(id),
      fetchCustomerWishlist(id),
      fetchCustomerAddresses(id),
      fetchCustomerVerification(id),
      ...(userId ? [fetchPhoneVerificationHistory(userId)] : [])
    ])
  }

  /** Clears every 360 tab (used when navigating between customers). */
  function resetCustomer360(): void {
    summary.value = null
    cart.value = null
    wishlist.value = []
    wishlistPagination.value = { count: 0, page: 1, pageSize: 20, hasNext: false }
    addresses.value = []
    verification.value = null
    phoneVerifications.value = []
    sectionLoading.value = {}
    sectionErrors.value = {}
  }

  /** CUSTOMER → STAFF (confirm in the UI first; cannot be undone here). */
  async function convertCustomerToStaff(id: number): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      currentCustomer.value = await customersApi.convertToStaff(id)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to convert the customer to staff'
      return false
    } finally {
      loading.value = false
    }
  }

  /** Staff toggle for the promotional-SMS opt-out (`PATCH {id}/`). */
  async function toggleSmsOptOut(id: number, optOut: boolean): Promise<boolean> {
    const updated = await updateCustomer(id, { sms_marketing_opt_out: optOut })
    return updated !== null
  }

  /** Replaces the account login phone (staff-only perm). */
  async function changeCustomerPhone(id: number, phone: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      currentCustomer.value = await customersApi.changePhone(id, { phone })
      await fetchCustomerVerification(id)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to change the phone number'
      return false
    } finally {
      loading.value = false
    }
  }

  function clearError(): void {
    error.value = null
  }

  return {
    customers,
    currentCustomer,
    loading,
    error,
    pagination,
    totalCustomers,
    activeCustomers,
    // Customer 360 (issue #147)
    summary,
    summaryView,
    cart,
    wishlist,
    wishlistPagination,
    addresses,
    verification,
    phoneVerifications,
    sectionLoading,
    sectionErrors,
    fetchCustomerSummary,
    fetchCustomerCart,
    fetchCustomerWishlist,
    fetchCustomerAddresses,
    fetchCustomerVerification,
    fetchPhoneVerificationHistory,
    fetchCustomer360,
    resetCustomer360,
    convertCustomerToStaff,
    toggleSmsOptOut,
    changeCustomerPhone,
    fetchCustomers,
    getCustomerById,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    setPage,
    clearError
  }
})
