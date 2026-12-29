import http from './http'
import type {
  OrderNotificationRecipient,
  OrderNotificationRecipientDetail,
  OrderNotificationRecipientParams,
  OrderNotificationRecipientRequest,
  PaginatedResponse
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/**
 * Internal addresses notified when an order is placed or cancelled. The
 * notification is a short alert for staff to act on, not a copy of the order;
 * `is_active` pauses a recipient without removing it.
 */
export const orderNotificationRecipientsApi = {
  /** Recipient rows; `search` covers email and name, `is_active` filters paused rows. */
  async list(params: OrderNotificationRecipientParams = {}): Promise<PaginatedResponse<OrderNotificationRecipient>> {
    return http.get<PaginatedResponse<OrderNotificationRecipient>>(
      `/api/v1/email/order-notification-recipients/${buildQuery(params)}`
    )
  },

  async getById(id: number): Promise<OrderNotificationRecipientDetail> {
    return http.get<OrderNotificationRecipientDetail>(`/api/v1/email/order-notification-recipients/${id}/`)
  },

  async create(data: OrderNotificationRecipientRequest): Promise<OrderNotificationRecipient> {
    return http.post<OrderNotificationRecipient>('/api/v1/email/order-notification-recipients/', data)
  },

  async update(id: number, data: OrderNotificationRecipientRequest): Promise<OrderNotificationRecipient> {
    return http.patch<OrderNotificationRecipient>(`/api/v1/email/order-notification-recipients/${id}/`, data)
  },

  /** Soft delete; the recipient is gone. */
  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/email/order-notification-recipients/${id}/`)
  }
}

export default orderNotificationRecipientsApi
