import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ordersApi } from '@/api/orders'
import { cartApi } from '@/api/cart'
import { useCartStore } from '@/stores/cart'
import type {
  ApiError,
  OrderAddressResponse,
  OrderDetailResponse,
  OrderItemResponse,
  OrderPricingResponse,
  OrderSummaryResponse
} from '@/api/types'

export interface OrderItem {
  productId: number
  name: string
  price: number
  quantity: number
  color: string
  size: string | null
  image: string | null
  productSlug: string | null
  /**
   * Catalog product id for product-level re-adds ("Buy again"), or `null`
   * when the payload resolves none. Distinct from `productId`, which is the
   * variant (or line) id used for display keys.
   */
  productRefId: number | null
}

/** One product-level line for "Buy again"; the cart API merges per product. */
export interface BuyAgainLine {
  productId: number
  name: string
  price: number
  quantity: number
}

export interface BuyAgainResult {
  added: BuyAgainLine[]
  /** Names of the items that could not be re-added (unavailable or unresolvable). */
  skipped: string[]
}

export interface OrderShippingAddress {
  name: string
  street: string
  city: string
  state: string
  zip: string
  country: string
  phone: string
}

export interface Order {
  /** Numeric order id as a string; also the route param for detail/invoice pages. */
  id: string
  invoiceNumber: string | null
  date: string
  /** Lower-cased status key ('pending', 'shipped', …) used for badge styling. */
  status: string
  statusLabel: string
  paymentStatus: string
  items: OrderItem[]
  itemCount: number
  subtotal: number
  shipping: number
  tax: number
  discount: number
  total: number
  shippingAddress: OrderShippingAddress | null
  billingAddress: OrderShippingAddress | null
  trackingNumber: string | null
  notes: string | null
}

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packaged: 'Packaged',
  shipped: 'Shipped',
  out_of_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled'
}

function statusKey(status: unknown): string {
  return String(status || '').toLowerCase() || 'pending'
}

function statusLabel(status: string, backendLabel?: string): string {
  return backendLabel || STATUS_LABELS[status] || status.charAt(0).toUpperCase() + status.slice(1)
}

function mapAddress(address: OrderAddressResponse | null | undefined): OrderShippingAddress | null {
  if (!address) return null
  const name = [address.first_name, address.last_name].filter(Boolean).join(' ').trim()
  return {
    name: name || 'Customer',
    street: [address.address_1, address.address_2].filter(Boolean).join(', ') || '-',
    city: address.city || '-',
    state: address.state || '-',
    zip: address.postcode || '-',
    country: address.country || '-',
    phone: address.phone || ''
  }
}

function mapVariantName(variantName: string | null | undefined): { color: string; size: string | null } {
  // Variant names look like "Red / L"; keep the old color/size display split.
  const parts = (variantName || '').split('/').map(part => part.trim()).filter(Boolean)
  return {
    color: parts[0] || '',
    size: parts[1] || null
  }
}

function mapOrderItems(detail: OrderDetailResponse): OrderItem[] {
  if (!Array.isArray(detail.items)) return []
  return detail.items.map(item => {
    const variant = item.product_variant
    const { color, size } = mapVariantName(variant?.name)
    return {
      productId: variant?.id ?? item.id,
      name: item.product_name || (typeof variant?.product === 'object' ? variant?.product?.name : variant?.product) || 'Product',
      price: toNumber(item.unit_price),
      quantity: item.quantity || 1,
      color,
      size,
      image: item.product_image || null,
      productSlug: item.product_slug || variant?.product_slug || variant?.slug || null,
      productRefId: resolveProductRefId(item)
    }
  })
}

/** Catalog product id for product-level re-adds; `null` when nothing resolves one. */
function resolveProductRefId(item: OrderItemResponse): number | null {
  const explicit = item.product_id
  if (typeof explicit === 'number' && Number.isFinite(explicit)) return explicit

  const product = item.product_variant?.product
  if (product && typeof product === 'object' && product.id != null) {
    const id = Number(product.id)
    return Number.isFinite(id) ? id : null
  }
  return null
}

/**
 * "Buy again" mapping: one line per product (the cart API merges per product).
 * Items without a resolvable product id — or without a name we can report —
 * are collected as skipped instead of being dropped silently.
 */
export function toBuyAgainLines(items: OrderItem[]): { lines: BuyAgainLine[]; skipped: string[] } {
  const byProduct = new Map<number, BuyAgainLine>()
  const skipped: string[] = []

  for (const item of items) {
    if (item.productRefId == null) {
      skipped.push(item.name || 'Item')
      continue
    }

    const existing = byProduct.get(item.productRefId)
    if (existing) {
      // Same product on several lines (different variants): one product-level
      // line, with the quantities merged.
      existing.quantity += item.quantity
    } else {
      byProduct.set(item.productRefId, {
        productId: item.productRefId,
        name: item.name,
        price: item.price,
        quantity: item.quantity
      })
    }
  }

  return { lines: [...byProduct.values()], skipped }
}

/**
 * The flat (older/admin-sale) totals some order payloads carry. Both order
 * shapes satisfy it structurally, so no cast is needed to read them.
 */
interface FlatOrderTotals {
  subtotal_amount?: string | number
  shipping_amount?: string | number
  tax_amount?: string | number
  discount_amount?: string | number
  total_amount?: string | number
}

function mapTotals(
  pricing: OrderPricingResponse | null | undefined,
  detail: OrderDetailResponse | OrderSummaryResponse
): { subtotal: number; shipping: number; tax: number; discount: number; total: number } {
  const full: FlatOrderTotals = detail
  return {
    subtotal: toNumber(pricing?.subtotal ?? full.subtotal_amount),
    shipping: toNumber(pricing?.shipping_charge ?? full.shipping_amount),
    tax: toNumber(pricing?.tax_total ?? full.tax_amount),
    discount: toNumber(pricing?.discount_total ?? full.discount_amount),
    total: toNumber(pricing?.grand_total ?? full.total_amount)
  }
}

function mapSummary(summary: OrderSummaryResponse): Order {
  const status = statusKey(summary.status)
  const totals = mapTotals(null, summary)
  return {
    id: String(summary.id),
    invoiceNumber: summary.invoice_number,
    date: summary.created_at || summary.sale_date,
    status,
    statusLabel: statusLabel(status),
    paymentStatus: String(summary.payment_status || '').toLowerCase(),
    items: [],
    itemCount: toNumber(summary.item_count),
    ...totals,
    shippingAddress: null,
    billingAddress: null,
    trackingNumber: null,
    notes: null
  }
}

function mapDetail(detail: OrderDetailResponse): Order {
  const status = statusKey(detail.status)
  const items = mapOrderItems(detail)
  const totals = mapTotals(detail.pricing, detail)
  return {
    id: String(detail.id),
    invoiceNumber: detail.invoice_number,
    date: detail.created_at || detail.sale_date,
    status,
    statusLabel: detail.status_label || statusLabel(status),
    paymentStatus: String(detail.payment_status || '').toLowerCase(),
    items,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    ...totals,
    shippingAddress: mapAddress(detail.shipping_address),
    billingAddress: mapAddress(detail.billing_address),
    trackingNumber: detail.tracking_number || null,
    notes: detail.notes || null
  }
}

function formatError(err: unknown, fallback: string): string {
  const apiError = err as ApiError
  return apiError?.message || fallback
}

export const useOrderStore = defineStore('orders', () => {
  const orders = ref<Order[]>([])
  const currentOrder = ref<Order | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const sortedOrders = computed(() => {
    return [...orders.value].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  })

  const getOrderById = (orderId: string) => {
    return orders.value.find(o => o.id === String(orderId)) || null
  }

  /** Loads the signed-in customer's own orders. */
  const fetchOrders = async (): Promise<void> => {
    loading.value = true
    error.value = null

    try {
      const response = await ordersApi.list()
      orders.value = response.map(mapSummary)
    } catch (err) {
      error.value = formatError(err, 'Failed to load your orders')
    } finally {
      loading.value = false
    }
  }

  const fetchOrderById = async (orderId: string | number): Promise<Order | null> => {
    loading.value = true
    error.value = null

    try {
      const detail = await ordersApi.getById(orderId)
      const mapped = mapDetail(detail)
      currentOrder.value = mapped

      const idx = orders.value.findIndex(order => order.id === mapped.id)
      if (idx >= 0) {
        orders.value[idx] = { ...orders.value[idx], ...mapped }
      }
      return mapped
    } catch (err) {
      error.value = formatError(err, 'Failed to load the order')
      return null
    } finally {
      loading.value = false
    }
  }

  /** Cancels a PENDING order and reloads its state. */
  const cancelOrder = async (orderId: string | number): Promise<{ success: boolean; error?: string }> => {
    error.value = null
    try {
      await ordersApi.cancel(orderId)
      await fetchOrderById(orderId)
      await fetchOrders()
      return { success: true }
    } catch (err) {
      const message = formatError(err, 'Failed to cancel the order')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Downloads the order invoice PDF from the backend. */
  const downloadInvoice = async (orderId: string | number): Promise<{ success: boolean; error?: string }> => {
    error.value = null
    try {
      const { blob, filename } = await ordersApi.downloadInvoice(orderId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename || `invoice-${orderId}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      return { success: true }
    } catch (err) {
      const message = formatError(err, 'Failed to download the invoice')
      error.value = message
      return { success: false, error: message }
    }
  }

  /**
   * Re-adds an order's items to the cart ("Buy again"). Lines are mapped to
   * product-level adds (the cart API merges per product); items that no longer
   * resolve to a product, or that the backend rejects as unavailable, are
   * skipped by name and everything else is still added.
   */
  const buyAgain = async (orderId: string | number): Promise<BuyAgainResult> => {
    error.value = null

    // The list rows carry no items; the detail does.
    let order = getOrderById(String(orderId))
    if (!order || order.items.length === 0) {
      order = await fetchOrderById(orderId)
    }
    if (!order) return { added: [], skipped: [] }

    const { lines, skipped } = toBuyAgainLines(order.items)
    const added: BuyAgainLine[] = []

    for (const line of lines) {
      try {
        await cartApi.add(line.productId, line.quantity)
        added.push(line)
      } catch {
        skipped.push(line.name)
      }
    }

    if (added.length > 0) {
      // Pull the authoritative cart (server lines merge per product).
      await useCartStore().loadCart()
    }
    return { added, skipped }
  }

  return {
    orders,
    currentOrder,
    loading,
    error,
    sortedOrders,
    getOrderById,
    fetchOrders,
    fetchOrderById,
    cancelOrder,
    downloadInvoice,
    buyAgain
  }
})
