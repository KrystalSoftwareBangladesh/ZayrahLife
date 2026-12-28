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

export default ordersApi
