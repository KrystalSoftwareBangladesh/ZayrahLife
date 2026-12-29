import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { customersApi } from '@/api/customers'
import { paymentMethodsApi } from '@/api/paymentMethods'
import { salesApi } from '@/api/sales'
import type {
  ApiError,
  CustomerCreateRequest,
  PaymentMethodListItem,
  SaleAccount,
  SaleCreateRequest,
  SaleDetail,
  SaleItemCreateRequest,
  SaleLinkedTransaction,
  SaleList,
  SaleListParams,
  SalePaymentMethod,
  SaleStatus,
  SaleStatusOption,
  SaleStatusesResponse,
  SaleUpdateRequest
} from '@/api/types'
import { ADMIN_PERMISSIONS, useAdminPermissions } from '@/composables/useAdminPermissions'
import { humanizeStatusLabel, normalizeStatusValue, statusValuesMatch } from '@/utils/status'

interface OrderFilters {
  status?: string
  channel?: string
}

interface OrderItem {
  productId: number
  variantId?: number
  name: string
  variant: string
  quantity: number
  price: number
}

interface NewOrderItem {
  productId: number
  productName: string
  quantity: number
  price: number
  variant?: string
  variantId?: number
}

interface NewOrder {
  customerId: number
  paymentMethodId?: number | null
  accountId?: number | null
  accountOverrideSelected?: boolean
  customerName: string
  customerEmail: string
  channel: string
  items: NewOrderItem[]
  shippingAddress: string
  paymentMethod?: string
  notes?: string
  subtotal?: number
  tax?: number
  shipping?: number
  total?: number
}

export interface AdminOrder {
  id: string
  apiId: string
  invoiceNumber: string | null
  saleDate: string
  customerId: number
  customerName: string
  customerEmail: string
  items: OrderItem[]
  subtotal: number
  shipping: number
  tax: number
  total: number
  status: string
  paymentMethodId: number | null
  paymentMethodConfig: SalePaymentMethod | null
  accountId: number | null
  account: SaleAccount | null
  accountingTransaction: SaleLinkedTransaction | null
  returnTransaction: SaleLinkedTransaction | null
  notes: string | null
  channel: string
  paymentMethod: string
  paymentMethodCode: string | null
  paymentStatus: string | null
  shippingAddress: string
  createdAt: string
  updatedAt: string
  isLocalOnly: boolean
}

// ── Mark-paid gating (issue #145) ─────────────────────────────

/** Everything the mark-paid state rule needs to decide visibility. */
export interface MarkPaidGate {
  status: string
  channel: string
  /** `UNPAID` / `COLLECTED`; `null` when the row predates payment tracking. */
  paymentStatus: string | null
  paymentMethodCode: string | null
  paymentMethodName: string | null
  /** Whether the signed-in user holds `sale_api.collect_sale_payment`. */
  canCollectPayment: boolean
}

/**
 * True when a payment method is Cash on Delivery. Payment methods are
 * backend data (no `cod` flag in the API), so the code is matched on its
 * normalized form (`cod`, `cash_on_delivery`, `cashondelivery`) with the
 * display name as a fallback. The backend stays authoritative: `mark-paid`
 * refuses anything it does not consider collectible.
 */
export function isCashOnDeliveryMethod(code?: string | null, name?: string | null): boolean {
  const normalize = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '')
  const normalizedCode = normalize(code)
  if (normalizedCode === 'cod' || normalizedCode === 'cashondelivery') return true
  const normalizedName = normalize(name)
  return normalizedName === 'cod' || normalizedName === 'cashondelivery'
}

/**
 * The P53 state rule: mark-paid is only offered for a DELIVERED + WEBSITE +
 * COD + UNPAID order, and only with `sale_api.collect_sale_payment`.
 * A missing `paymentStatus` counts as unpaid (rows rendered before the
 * backend tracked collections); the backend still validates every call.
 */
export function isMarkPaidEligible(gate: MarkPaidGate): boolean {
  return (
    gate.canCollectPayment &&
    statusValuesMatch(gate.status, 'DELIVERED') &&
    statusValuesMatch(gate.channel, 'WEBSITE') &&
    isCashOnDeliveryMethod(gate.paymentMethodCode, gate.paymentMethodName) &&
    (gate.paymentStatus == null || statusValuesMatch(gate.paymentStatus, 'UNPAID'))
  )
}

// ── Orders list filters & CSV export (issue #152) ─────────────

/** UI filter set of the admin orders lists; empty fields are not sent. */
export interface OrderListFilters {
  search?: string
  status?: string
  /** Display-style channel value from `GET /api/v1/sales/channels/`. */
  channel?: string
  customer?: number | null
  start_date?: string
  end_date?: string
}

/** Maps the UI filters onto `salesApi.list` params (round-trips to the API). */
export function toSaleListParams(filters: OrderListFilters = {}): SaleListParams {
  const params: SaleListParams = {}
  if (filters.search) params.search = filters.search
  if (filters.status) params.status = filters.status
  if (filters.channel) params.channel = filters.channel
  if (filters.customer != null) params.customer = filters.customer
  if (filters.start_date) params.start_date = filters.start_date
  if (filters.end_date) params.end_date = filters.end_date
  return params
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Client-side CSV of the current filtered order view (issue #152). */
export function buildOrdersCsv(orders: AdminOrder[]): string {
  const header = [
    'Order ID', 'Invoice #', 'Customer', 'Email', 'Channel', 'Status',
    'Payment Method', 'Payment Status', 'Account', 'Items',
    'Subtotal', 'Shipping', 'Tax', 'Total', 'Sale Date'
  ]
  const lines = orders.map(order => ([
    order.id,
    order.invoiceNumber ?? '',
    order.customerName,
    order.customerEmail,
    order.channel,
    order.status,
    order.paymentMethod,
    order.paymentStatus ?? '',
    order.account ? `${order.account.code} - ${order.account.name}` : '',
    String(order.items.length),
    order.subtotal.toFixed(2),
    order.shipping.toFixed(2),
    order.tax.toFixed(2),
    order.total.toFixed(2),
    order.saleDate
  ] as Array<string | number>).map(csvCell).join(','))

  return [header.join(','), ...lines].join('\n')
}

const fallbackStatuses: SaleStatusesResponse = {
  default: 'PENDING',
  statuses: [
    { value: 'PENDING', label: 'Pending' },
    { value: 'PROCESSING', label: 'Processing' },
    { value: 'SHIPPED', label: 'Shipped' },
    { value: 'DELIVERED', label: 'Delivered' },
    { value: 'CANCELLED', label: 'Cancelled' }
  ],
  transitions: {
    PENDING: ['PROCESSING', 'CANCELLED'],
    PROCESSING: ['SHIPPED', 'DELIVERED', 'CANCELLED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: [],
    CANCELLED: []
  }
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim() !== '') return Number(value)
  return 0
}

function toApiDate(value?: string): string {
  const parsed = value ? new Date(value) : new Date()
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().split('T')[0]
  return parsed.toISOString().split('T')[0]
}

function buildStatusOption(value: string, label?: string): SaleStatusOption {
  return {
    value,
    label: label || humanizeStatusLabel(value)
  }
}

function normalizeTransitions(transitions: Record<string, string[]> = {}): Record<string, string[]> {
  return Object.entries(transitions).reduce<Record<string, string[]>>((acc, [status, nextStatuses]) => {
    acc[normalizeStatusValue(status)] = Array.from(
      new Set((Array.isArray(nextStatuses) ? nextStatuses : []).map(nextStatus => normalizeStatusValue(nextStatus)).filter(Boolean))
    )
    return acc
  }, {})
}

function getSaleCustomer(sale: Partial<SaleDetail & SaleList>) {
  if (sale.customer && typeof sale.customer === 'object') {
    return {
      id: sale.customer.id,
      name: sale.customer.full_name || 'Unknown Customer',
      email: sale.customer.email || ''
    }
  }

  return {
    id: typeof sale.customer === 'number' ? sale.customer : 0,
    name: sale.customer_name || 'Unknown Customer',
    email: sale.customer_email || ''
  }
}

function getSaleAccount(sale: Partial<SaleDetail & SaleList>): SaleAccount | null {
  if (sale.account && typeof sale.account === 'object') {
    return {
      id: sale.account.id,
      code: sale.account.code,
      name: sale.account.name,
      account_type: sale.account.account_type
    }
  }

  return null
}

function getSalePaymentMethod(sale: Partial<SaleDetail & SaleList>): SalePaymentMethod | null {
  if (sale.payment_method && typeof sale.payment_method === 'object') {
    return {
      id: sale.payment_method.id,
      code: sale.payment_method.code,
      name: sale.payment_method.name,
      description: sale.payment_method.description || null,
      is_active: sale.payment_method.is_active,
      sort_order: sale.payment_method.sort_order ?? null,
      allow_account_override: !!sale.payment_method.allow_account_override,
      default_account_id: sale.payment_method.default_account_id ?? null,
      default_account: sale.payment_method.default_account || null
    }
  }

  return null
}

function formatApiErrorMessage(apiError: ApiError, fallbackMessage: string): string {
  const payload = apiError.data
  if (payload && typeof payload === 'object') {
    const messages = Object.entries(payload as Record<string, unknown>).flatMap(([field, value]) => {
      if (field === 'detail' || field === 'message') return []
      if (Array.isArray(value)) {
        return value.map(item => `${field}: ${String(item)}`)
      }
      if (typeof value === 'string') {
        return [`${field}: ${value}`]
      }
      return []
    })

    if (messages.length > 0) return messages.join(' ')
  }

  return apiError.message || fallbackMessage
}

function normalizeSaleOrder(sale: Partial<SaleDetail & SaleList>): AdminOrder {
  const customer = getSaleCustomer(sale)
  const paymentMethod = getSalePaymentMethod(sale)
  const account = getSaleAccount(sale)
  const mappedItems: OrderItem[] = Array.isArray(sale.items)
    ? sale.items.map(item => ({
      productId: item.product_variant?.id ?? item.product_id ?? item.id ?? 0,
      variantId: item.product_variant?.id,
      name: item.product_name || item.product_variant?.product || 'Product',
      variant: item.variant || [item.product_variant?.color, item.product_variant?.size].filter(Boolean).join(' / '),
      quantity: item.quantity || 1,
      price: toNumber(item.unit_price)
    }))
    : []

  const createdAt = sale.created_at || (sale.sale_date ? `${sale.sale_date}T00:00:00.000Z` : new Date().toISOString())

  return {
    id: String(sale.order_number || sale.id || ''),
    apiId: String(sale.id || sale.order_number || ''),
    invoiceNumber: sale.invoice_number || null,
    saleDate: sale.sale_date || createdAt.split('T')[0],
    customerId: customer.id,
    customerName: customer.name,
    customerEmail: customer.email,
    items: mappedItems,
    subtotal: toNumber(sale.subtotal_amount),
    shipping: toNumber(sale.shipping_amount),
    tax: toNumber(sale.tax_amount),
    total: toNumber(sale.total_amount),
    status: String(sale.status || fallbackStatuses.default),
    paymentMethodId: typeof sale.payment_method_id === 'number' ? sale.payment_method_id : paymentMethod?.id || null,
    paymentMethodConfig: paymentMethod,
    accountId: typeof sale.account_id === 'number' ? sale.account_id : account?.id || null,
    account,
    accountingTransaction: sale.accounting_transaction || null,
    returnTransaction: sale.return_transaction || null,
    notes: sale.notes || null,
    channel: sale.channel || 'WEBSITE',
    paymentMethod: paymentMethod?.name || (typeof sale.payment_method === 'string' ? sale.payment_method : 'CARD'),
    paymentMethodCode: paymentMethod?.code || (typeof sale.payment_method === 'string' ? sale.payment_method : null),
    paymentStatus: sale.payment_status ?? null,
    shippingAddress: sale.shipping_address || '-',
    createdAt,
    updatedAt: sale.updated_at || createdAt,
    isLocalOnly: false
  }
}

function mapCreateItems(data: NewOrder): SaleItemCreateRequest[] {
  return data.items
    .filter(item => typeof item.variantId === 'number' && item.variantId > 0)
    .map(item => ({
      product_variant_id: item.variantId as number,
      quantity: item.quantity,
      unit_price: String(item.price.toFixed(2)),
      line_total: String((item.price * item.quantity).toFixed(2))
    }))
}

function buildCreatePayload(data: NewOrder, customerId: number, items: SaleItemCreateRequest[]): SaleCreateRequest {
  const payload: SaleCreateRequest = {
    customer: customerId,
    sale_date: toApiDate(),
    channel: data.channel,
    discount_amount: '0.00',
    tax_amount: String((data.tax ?? 0).toFixed(2)),
    notes: data.notes || null,
    items
  }

  if (typeof data.paymentMethodId === 'number' && data.paymentMethodId > 0) {
    payload.payment_method_id = data.paymentMethodId
  }

  if (typeof data.accountId === 'number' && data.accountId > 0 && (data.accountOverrideSelected || !payload.payment_method_id)) {
    payload.account_id = data.accountId
  }

  return payload
}

export const useOrderStore = defineStore('adminOrders', () => {
  // Permission seam for destructive actions (see useAdminPermissions docs).
  const { can } = useAdminPermissions()

  // No mock seed: the list starts empty and only ever contains rows fetched
  // from (or explicitly saved against) the sales API, so the admin never shows
  // fabricated orders while data is loading.
  const orders = ref<AdminOrder[]>([])
  const saleDetails = ref<Record<string, SaleDetail>>({})
  const paymentMethods = ref<PaymentMethodListItem[]>([])
  const loading = ref(false)
  const paymentMethodsLoading = ref(false)
  const error = ref<string | null>(null)
  const walkInCustomerId = ref<number | null>(null)
  const statusLoading = ref(false)
  const statusMetadataLoaded = ref(false)
  const defaultStatus = ref(fallbackStatuses.default)
  const configuredStatusOptions = ref<SaleStatusOption[]>(fallbackStatuses.statuses)
  const statusTransitions = ref<Record<string, string[]>>(normalizeTransitions(fallbackStatuses.transitions))

  const statusOptions = computed(() => {
    const merged = [...configuredStatusOptions.value]
    orders.value.forEach(order => {
      if (!merged.some(option => statusValuesMatch(option.value, order.status))) {
        merged.push(buildStatusOption(order.status))
      }
    })
    return merged
  })
  const apiStatusOptions = computed(() => [...configuredStatusOptions.value])
  const activePaymentMethods = computed(() =>
    [...paymentMethods.value]
      .filter(method => method.is_active !== false)
      .sort((left, right) => (left.sort_order ?? 9999) - (right.sort_order ?? 9999))
  )

  const totalOrders = computed(() => orders.value.length)
  const totalRevenue = computed(() => orders.value.reduce((sum, order) => sum + order.total, 0))
  const pendingOrders = computed(() =>
    orders.value.filter(order =>
      statusValuesMatch(order.status, defaultStatus.value) ||
      statusValuesMatch(order.status, 'PENDING') ||
      statusValuesMatch(order.status, 'DRAFT')
    ).length
  )
  const processingOrders = computed(() =>
    orders.value.filter(order =>
      statusValuesMatch(order.status, 'PROCESSING') ||
      statusValuesMatch(order.status, 'CONFIRMED')
    ).length
  )

  const ordersByStatus = computed(() => {
    const grouped: Record<string, typeof orders.value> = {}
    orders.value.forEach(order => {
      const key = normalizeStatusValue(order.status) || defaultStatus.value
      if (!grouped[key]) grouped[key] = []
      grouped[key].push(order)
    })
    return grouped
  })

  function resolveStatusValue(status: string): string {
    const matched = statusOptions.value.find(option => statusValuesMatch(option.value, status))
    return matched?.value || status
  }

  function getOrderById(identifier: string) {
    return orders.value.find(order => order.apiId === identifier || order.id === identifier)
  }

  function getPaymentMethodById(id: number | null | undefined): PaymentMethodListItem | null {
    if (!id) return null
    return paymentMethods.value.find(method => method.id === id) || null
  }

  function getSaleDetailById(identifier: string): SaleDetail | null {
    const order = getOrderById(identifier)
    if (!order) return saleDetails.value[identifier] || null

    return (
      saleDetails.value[order.apiId] ||
      saleDetails.value[order.id] ||
      null
    )
  }

  function storeSaleDetail(detail: SaleDetail): void {
    const id = String(detail.id)
    saleDetails.value[id] = detail
    if (detail.order_number) {
      saleDetails.value[String(detail.order_number)] = detail
    }
  }

  function upsertOrderFromSale(sale: Partial<SaleDetail & SaleList>): AdminOrder {
    const normalized = normalizeSaleOrder(sale)
    const existingIndex = orders.value.findIndex(order => order.apiId === normalized.apiId || order.id === normalized.id)

    if (existingIndex >= 0) {
      orders.value.splice(existingIndex, 1, normalized)
    } else {
      orders.value.unshift(normalized)
    }

    return normalized
  }

  function isPendingStatus(status: string): boolean {
    return (
      statusValuesMatch(status, defaultStatus.value) ||
      statusValuesMatch(status, 'PENDING') ||
      statusValuesMatch(status, 'DRAFT')
    )
  }

  function canDeleteOrder(identifier: string): boolean {
    const order = getOrderById(identifier)
    if (!order) return false
    if (order.isLocalOnly) return isPendingStatus(order.status)
    return isPendingStatus(order.status)
  }

  function getStatusLabel(status: string): string {
    return statusOptions.value.find(option => statusValuesMatch(option.value, status))?.label || humanizeStatusLabel(status)
  }

  function getAvailableStatuses(currentStatus?: string): SaleStatusOption[] {
    if (!currentStatus) return statusOptions.value

    const normalizedCurrentStatus = normalizeStatusValue(currentStatus)
    if (Object.keys(statusTransitions.value).length === 0) {
      return statusOptions.value
    }

    const nextStatuses = statusTransitions.value[normalizedCurrentStatus]
    if (!nextStatuses) {
      return [buildStatusOption(resolveStatusValue(currentStatus), getStatusLabel(currentStatus))]
    }

    const allowedValues = Array.from(new Set([normalizedCurrentStatus, ...nextStatuses]))
    return allowedValues.map(status => {
      const matched = statusOptions.value.find(option => statusValuesMatch(option.value, status))
      return matched || buildStatusOption(status)
    })
  }

  function canTransition(fromStatus: string, toStatus: string): boolean {
    if (statusValuesMatch(fromStatus, toStatus)) return true
    if (Object.keys(statusTransitions.value).length === 0) return true

    const allowed = statusTransitions.value[normalizeStatusValue(fromStatus)]
    if (!allowed) return false

    return allowed.some(status => statusValuesMatch(status, toStatus))
  }

  function getTransitionLabels(status: string): string[] {
    const allowed = statusTransitions.value[normalizeStatusValue(status)] || []
    return allowed.map(nextStatus => getStatusLabel(nextStatus))
  }

  async function fetchStatusMetadata(force = false): Promise<void> {
    if (statusMetadataLoaded.value && !force) return

    statusLoading.value = true

    try {
      const response = await salesApi.getStatuses()
      const nextOptions = Array.isArray(response.statuses) && response.statuses.length > 0
        ? response.statuses.map(status => buildStatusOption(status.value, status.label))
        : fallbackStatuses.statuses

      configuredStatusOptions.value = nextOptions
      defaultStatus.value = response.default || nextOptions[0]?.value || fallbackStatuses.default
      statusTransitions.value = normalizeTransitions(response.transitions)
      statusMetadataLoaded.value = true
    } catch {
      configuredStatusOptions.value = fallbackStatuses.statuses
      defaultStatus.value = fallbackStatuses.default
      statusTransitions.value = normalizeTransitions(fallbackStatuses.transitions)
      statusMetadataLoaded.value = true
    } finally {
      statusLoading.value = false
    }
  }

  async function fetchPaymentMethods(force = false): Promise<void> {
    if (paymentMethods.value.length > 0 && !force) return

    paymentMethodsLoading.value = true

    try {
      const items: PaymentMethodListItem[] = []
      let page = 1
      let hasNext = true

      while (hasNext && page <= 20) {
        const response = await paymentMethodsApi.list({
          page,
          page_size: 100,
          ordering: 'sort_order',
          is_active: true
        })
        items.push(...response.results)
        hasNext = !!response.next
        page += 1
      }

      paymentMethods.value = items
    } catch (err) {
      const apiError = err as ApiError
      error.value = formatApiErrorMessage(apiError, 'Failed to fetch payment methods')
      paymentMethods.value = []
    } finally {
      paymentMethodsLoading.value = false
    }
  }

  async function fetchOrders(filters: OrderListFilters = {}): Promise<void> {
    loading.value = true
    error.value = null

    try {
      await fetchStatusMetadata()
      const response = await salesApi.list({
        page: 1,
        page_size: 100,
        ordering: '-sale_date',
        ...toSaleListParams(filters)
      })
      orders.value = response.results.map(normalizeSaleOrder)
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch sales orders'
    } finally {
      loading.value = false
    }
  }

  async function fetchOrderById(identifier: string): Promise<AdminOrder | null> {
    const existing = getOrderById(identifier)
    if (existing?.isLocalOnly) return existing

    if (existing && getSaleDetailById(identifier)) {
      return existing
    }

    loading.value = true
    error.value = null

    try {
      await fetchStatusMetadata()
      const detail = await salesApi.getById(identifier)
      storeSaleDetail(detail)
      return upsertOrderFromSale(detail)
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch sale details'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateOrderStatus(identifier: string, status: string): Promise<boolean> {
    const order = getOrderById(identifier)
    if (!order) return false

    const nextStatus = resolveStatusValue(status)
    if (!canTransition(order.status, nextStatus)) {
      error.value = `Transition from ${getStatusLabel(order.status)} to ${getStatusLabel(nextStatus)} is not allowed.`
      return false
    }

    const previousStatus = order.status
    const previousUpdatedAt = order.updatedAt

    order.status = nextStatus
    order.updatedAt = new Date().toISOString()
    error.value = null

    if (order.isLocalOnly) {
      return true
    }

    try {
      const payload: SaleUpdateRequest = {
        status: nextStatus as SaleStatus
      }
      const response = await salesApi.update(order.apiId, payload)
      storeSaleDetail(response)
      upsertOrderFromSale(response)
      return true
    } catch (err) {
      const apiError = err as ApiError
      order.status = previousStatus
      order.updatedAt = previousUpdatedAt
      error.value = formatApiErrorMessage(apiError, 'Failed to update sale status')
      return false
    }
  }

  async function confirmOrder(identifier: string): Promise<boolean> {
    const nextStatus = statusOptions.value.find(option =>
      statusValuesMatch(option.value, 'PROCESSING') || statusValuesMatch(option.value, 'CONFIRMED')
    )

    if (!nextStatus) return false
    return updateOrderStatus(identifier, nextStatus.value)
  }

  async function cancelOrder(identifier: string): Promise<boolean> {
    if (!can(ADMIN_PERMISSIONS.changeSale)) {
      error.value = 'You do not have permission to cancel orders.'
      return false
    }

    const nextStatus = statusOptions.value.find(option => statusValuesMatch(option.value, 'CANCELLED'))
    if (!nextStatus) return false
    return updateOrderStatus(identifier, nextStatus.value)
  }

  function filterOrders(filters: OrderFilters) {
    let result = [...orders.value]
    if (filters.status) {
      result = result.filter(order => statusValuesMatch(order.status, filters.status))
    }
    if (filters.channel) {
      result = result.filter(order => order.channel === filters.channel)
    }
    return result
  }

  function buildWalkInCustomerPayload(): CustomerCreateRequest {
    return {
      first_name: 'Walk-in',
      last_name: 'Customer',
      customer_type: 'POS',
      notes: 'Auto-created walk-in customer from POS flow.'
    }
  }

  async function resolveCustomerId(data: NewOrder): Promise<number | null> {
    if (data.customerId > 0) return data.customerId

    const email = data.customerEmail.trim().toLowerCase()
    if (email) {
      try {
        const response = await customersApi.list({ search: email, page: 1, page_size: 20 })
        const matched = response.results.find(customer => customer.email?.toLowerCase() === email)
        if (matched) return matched.id
      } catch {
        // Continue with a create attempt if lookup fails.
      }
    }

    if (walkInCustomerId.value) return walkInCustomerId.value

    try {
      const response = await customersApi.list({ search: 'walk-in customer', page: 1, page_size: 20 })
      const existing = response.results.find(customer => customer.full_name?.toLowerCase() === 'walk-in customer')
      if (existing) {
        walkInCustomerId.value = existing.id
        return existing.id
      }
    } catch {
      // Continue with create flow.
    }

    try {
      const created = await customersApi.create(buildWalkInCustomerPayload())
      walkInCustomerId.value = created.id
      return created.id
    } catch {
      return null
    }
  }

  async function addOrder(data: NewOrder): Promise<AdminOrder | null> {
    const orderNum = orders.value.length + 1
    const year = new Date().getFullYear()
    const subtotal = data.subtotal ?? data.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
    const tax = data.tax ?? subtotal * 0.05
    const shipping = data.shipping ?? 0
    const total = data.total ?? (subtotal + tax + shipping)
    const initialStatus = resolveStatusValue(defaultStatus.value)

    const fallbackOrder: AdminOrder = {
      id: `ORD-${year}-${String(orderNum).padStart(3, '0')}`,
      apiId: `ORD-${year}-${String(orderNum).padStart(3, '0')}`,
      invoiceNumber: null,
      saleDate: toApiDate(),
      customerId: data.customerId,
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      items: data.items.map(item => ({
        productId: item.productId,
        name: item.productName,
        variant: item.variant || '',
        quantity: item.quantity,
        price: item.price
      })),
      subtotal,
      shipping,
      tax,
      total,
      status: initialStatus,
      paymentMethodId: data.paymentMethodId || null,
      paymentMethodConfig: null,
      accountId: data.accountId || null,
      account: null,
      accountingTransaction: null,
      returnTransaction: null,
      notes: data.notes || null,
      channel: data.channel,
      paymentMethod: data.paymentMethod || 'Credit Card',
      paymentMethodCode: null,
      paymentStatus: 'UNPAID',
      shippingAddress: data.shippingAddress,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isLocalOnly: true
    }

    const customerId = await resolveCustomerId(data)
    const saleItems = mapCreateItems(data)
    const hasValidCustomer = typeof customerId === 'number' && customerId > 0
    const hasItems = saleItems.length === data.items.length && data.items.length > 0
    const hasPaymentMethod = Number.isFinite(data.paymentMethodId) && Number(data.paymentMethodId) > 0
    const hasAccount = Number.isFinite(data.accountId) && Number(data.accountId) > 0
    if (!hasValidCustomer || !hasItems) {
      error.value = 'Order saved locally because customer or product variant mapping is incomplete.'
      orders.value.unshift(fallbackOrder)
      return fallbackOrder
    }
    if (!hasPaymentMethod && !hasAccount) {
      error.value = 'Select a payment method or account before creating the sale.'
      return null
    }

    try {
      const created = await salesApi.create(
        buildCreatePayload({ ...data, customerId, subtotal, tax, shipping, total }, customerId, saleItems)
      )
      storeSaleDetail(created)
      return upsertOrderFromSale(created)
    } catch (err) {
      const apiError = err as ApiError
      error.value = formatApiErrorMessage(apiError, 'Failed to create sale order in API')
      return null
    }
  }

  async function updateOrderDetails(identifier: string, payload: SaleUpdateRequest): Promise<boolean> {
    const order = getOrderById(identifier)
    if (!order) return false

    error.value = null

    if (order.isLocalOnly) {
      if (payload.payment_method_id !== undefined) {
        order.paymentMethodId = payload.payment_method_id ?? null
        const paymentMethod = getPaymentMethodById(order.paymentMethodId)
        order.paymentMethodConfig = paymentMethod
        order.paymentMethod = paymentMethod?.name || order.paymentMethod
      }
      if (payload.account_id !== undefined) {
        order.accountId = payload.account_id
      }
      if (payload.notes !== undefined) {
        order.notes = payload.notes || null
      }
      return true
    }

    try {
      const response = await salesApi.update(order.apiId, payload)
      storeSaleDetail(response)
      upsertOrderFromSale(response)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = formatApiErrorMessage(apiError, 'Failed to update sale')
      return false
    }
  }

  async function deleteOrder(identifier: string): Promise<boolean> {
    const index = orders.value.findIndex(order => order.apiId === identifier || order.id === identifier)
    if (index < 0) return false

    if (!can(ADMIN_PERMISSIONS.deleteSale)) {
      error.value = 'You do not have permission to delete orders.'
      return false
    }

    if (!canDeleteOrder(identifier)) {
      error.value = 'Only pending orders can be deleted.'
      return false
    }

    const [removed] = orders.value.splice(index, 1)

    if (removed.isLocalOnly) {
      return true
    }

    try {
      await salesApi.delete(removed.apiId)
      return true
    } catch (err) {
      orders.value.splice(index, 0, removed)
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete sale order'
      return false
    }
  }

  function clearError(): void {
    error.value = null
  }

  // ── Admin order actions (issue #145) ─────────────────────────

  /** The mark-paid state rule for one order (see {@link isMarkPaidEligible}). */
  function markPaidGateFor(order: AdminOrder): MarkPaidGate {
    return {
      status: order.status,
      channel: order.channel,
      paymentStatus: order.paymentStatus,
      paymentMethodCode: order.paymentMethodCode || order.paymentMethodConfig?.code || null,
      paymentMethodName: order.paymentMethod,
      canCollectPayment: can(ADMIN_PERMISSIONS.collectSalePayment)
    }
  }

  /** May the signed-in user mark this order paid? (visibility rule) */
  function canMarkOrderPaid(identifier: string): boolean {
    const order = getOrderById(identifier)
    return order ? isMarkPaidEligible(markPaidGateFor(order)) : false
  }

  /**
   * Collects the Cash on Delivery payment and refreshes the order from the
   * returned sale (`payment_status: 'COLLECTED'`, `collection_transaction`).
   */
  async function markOrderPaid(identifier: string): Promise<boolean> {
    const order = getOrderById(identifier)
    if (!order) return false

    if (!isMarkPaidEligible(markPaidGateFor(order))) {
      error.value = 'Only unpaid Cash on Delivery website orders that are delivered can be marked paid.'
      return false
    }

    error.value = null

    try {
      const updated = await salesApi.markPaid(order.apiId)
      storeSaleDetail(updated)
      upsertOrderFromSale(updated)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = formatApiErrorMessage(apiError, 'Failed to mark the order paid')
      return false
    }
  }

  /** Triggers a browser download for a blob the API answered. */
  function savePdfBlob(blob: Blob, filename: string | null, fallbackName: string): void {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename || fallbackName
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  /** Downloads the staff invoice PDF (perm `sale_api.view_sale`). */
  async function downloadInvoicePdf(identifier: string): Promise<{ success: boolean; error?: string }> {
    const order = getOrderById(identifier)
    if (!order) return { success: false, error: 'Order not found.' }

    try {
      const { blob, filename } = await salesApi.downloadInvoice(order.apiId)
      savePdfBlob(blob, filename, `invoice-${order.apiId}.pdf`)
      return { success: true }
    } catch (err) {
      const apiError = err as ApiError
      const message = formatApiErrorMessage(apiError, 'Failed to download the invoice')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Downloads the staff packing-slip PDF (perm `sale_api.view_sale`). */
  async function downloadPackingSlipPdf(identifier: string): Promise<{ success: boolean; error?: string }> {
    const order = getOrderById(identifier)
    if (!order) return { success: false, error: 'Order not found.' }

    try {
      const { blob, filename } = await salesApi.downloadPackingSlip(order.apiId)
      savePdfBlob(blob, filename, `packing-slip-${order.apiId}.pdf`)
      return { success: true }
    } catch (err) {
      const apiError = err as ApiError
      const message = formatApiErrorMessage(apiError, 'Failed to download the packing slip')
      error.value = message
      return { success: false, error: message }
    }
  }

  // ── Orders list filters & CSV export (issue #152) ─────────────

  /** Exports the given (already filtered) orders as a CSV download. */
  function downloadOrdersCsv(rows: AdminOrder[]): void {
    const csv = buildOrdersCsv(rows)
    savePdfBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), null, 'orders.csv')
  }

  return {
    orders,
    saleDetails,
    paymentMethods,
    loading,
    paymentMethodsLoading,
    error,
    statusLoading,
    statusOptions,
    apiStatusOptions,
    defaultStatus,
    statusTransitions,
    totalOrders,
    totalRevenue,
    pendingOrders,
    processingOrders,
    ordersByStatus,
    activePaymentMethods,
    fetchStatusMetadata,
    fetchPaymentMethods,
    fetchOrders,
    fetchOrderById,
    getOrderById,
    getPaymentMethodById,
    getSaleDetailById,
    isPendingStatus,
    canDeleteOrder,
    getStatusLabel,
    getAvailableStatuses,
    getTransitionLabels,
    canTransition,
    updateOrderStatus,
    updateOrderDetails,
    confirmOrder,
    cancelOrder,
    filterOrders,
    addOrder,
    deleteOrder,
    clearError,
    canMarkOrderPaid,
    markOrderPaid,
    downloadInvoicePdf,
    downloadPackingSlipPdf,
    downloadOrdersCsv,
    statusValuesMatch
  }
})
