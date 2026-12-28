import http from './http'
import type {
  OrderCancelResponse,
  OrderDetailResponse,
  OrderSummaryResponse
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
  }
}

export default ordersApi
