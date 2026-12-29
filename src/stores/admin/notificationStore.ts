import { defineStore } from 'pinia'
import { ref } from 'vue'
import { orderNotificationRecipientsApi } from '@/api/notifications'
import { formatApiError } from '@/utils/apiErrors'
import type {
  OrderNotificationRecipient,
  OrderNotificationRecipientParams,
  OrderNotificationRecipientRequest
} from '@/api/types'

export interface NotificationActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** Internal addresses notified when an order is placed or cancelled. */
export const useNotificationStore = defineStore('notifications', () => {
  const recipients = ref<OrderNotificationRecipient[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<OrderNotificationRecipientParams>({})

  async function fetchRecipients(params: OrderNotificationRecipientParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await orderNotificationRecipientsApi.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })
      recipients.value = response.results ?? []
      pagination.value = {
        count: response.count ?? recipients.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the notification recipients')
      recipients.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchRecipients({ page })
  }

  async function createRecipient(data: OrderNotificationRecipientRequest): Promise<NotificationActionResult<OrderNotificationRecipient>> {
    error.value = null
    try {
      const recipient = await orderNotificationRecipientsApi.create(data)
      await fetchRecipients({ page: pagination.value.page })
      return { success: true, result: recipient }
    } catch (err) {
      const message = formatApiError(err, 'Failed to add the recipient')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateRecipient(id: number, data: OrderNotificationRecipientRequest): Promise<NotificationActionResult<OrderNotificationRecipient>> {
    error.value = null
    try {
      const recipient = await orderNotificationRecipientsApi.update(id, data)
      await fetchRecipients({ page: pagination.value.page })
      return { success: true, result: recipient }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the recipient')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removeRecipient(id: number): Promise<NotificationActionResult<void>> {
    error.value = null
    try {
      await orderNotificationRecipientsApi.remove(id)
      await fetchRecipients({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to remove the recipient')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    recipients,
    loading,
    error,
    pagination,
    fetchRecipients,
    setPage,
    createRecipient,
    updateRecipient,
    removeRecipient
  }
})
