import http from './http'
import type {
  OrderCancelResponse,
  OrderDetailResponse,
  OrderSummaryResponse,
  TrackedOrder
} from './types'

export type OrderListResponse = OrderSummaryResponse[] | { results?: OrderSummaryResponse[] }

function normalizeList(response: OrderListResponse): OrderSummaryResponse[] {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.results)) return response.results
  return []
}

export const ordersApi = {
  /** The signed-in customer's own orders (plain array or `{ results }`). */
  async list(): Promise<OrderSummaryResponse[]> {
    const response = await http.get<OrderListResponse>('/api/v1/orders/')
    return normalizeList(response)
  },

  async getById(orderId: number | string): Promise<OrderDetailResponse> {
    return http.get<OrderDetailResponse>(`/api/v1/orders/${orderId}/`)
  },

  /** Only PENDING orders can be cancelled. */
  async cancel(orderId: number | string): Promise<OrderCancelResponse> {
    return http.post<OrderCancelResponse>(`/api/v1/orders/${orderId}/cancel/`)
  },

  /** The order invoice as a PDF. */
  async downloadInvoice(orderId: number | string): Promise<{ blob: Blob; filename: string | null }> {
    return http.getBlob(`/api/v1/orders/${orderId}/invoice/`)
  },

  /**
   * Public tracking by invoice number — no sign-in required.
   * Unknown or inactive invoices return `404`.
   */
  async trackOrderByInvoice(invoiceNumber: string): Promise<TrackedOrder> {
    return http.get<TrackedOrder>(`/api/v1/sales/track/${encodeURIComponent(invoiceNumber.trim())}/`, {
      skipAuth: true
    })
  }
}

// ── Returns & exchanges (issue #177) ───────────────────────────
// BEGIN issue#177 block

/**
 * PROBE FINDING (2026-12-29, read-only probes against the live API and
 * `GET /schema/`): the shared API exposes **no** customer return/exchange
 * surface. The customer order endpoints are exactly list / retrieve /
 * cancel / invoice (`/api/v1/orders/…`); the `RETURNED` status can only be
 * set by staff through `POST /api/v1/sales/{id}/update-status/`, and
 * `REFUND` exists only as an internal inventory-movement type. Every
 * return-looking route probed answered `404`: `/api/v1/returns/`,
 * `/api/v1/order-returns/`, `/api/v1/return-requests/`,
 * `/api/v1/exchanges/`, `/api/v1/orders/{id}/return/`,
 * `/api/v1/orders/{id}/return-request/`. The storefront therefore renders
 * return guidance only ("contact support") — no invented API client. When
 * a return-request endpoint lands, add `ordersApi.requestReturn` here.
 */

/** Presentation state of the returns UI for one order status. */
export type ReturnRequestState = 'ELIGIBLE' | 'ALREADY_RETURNED' | 'UNAVAILABLE'

/**
 * Maps an order status (any case; the order store lower-cases its keys) to
 * the returns UI state: only a delivered order can ask support for a return
 * or exchange, and a returned order shows its own message.
 */
export function returnRequestState(status: string): ReturnRequestState {
  const key = status.trim().toLowerCase()
  if (key === 'returned') return 'ALREADY_RETURNED'
  return key === 'delivered' ? 'ELIGIBLE' : 'UNAVAILABLE'
}

// END issue#177 block

export default ordersApi
