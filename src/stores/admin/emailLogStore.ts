import { defineStore } from 'pinia'
import { ref } from 'vue'
import { emailLogsApi } from '@/api/email'
import { formatApiError } from '@/utils/apiErrors'
import type {
  EmailLog,
  EmailLogListParams,
  MessageLogSummary,
  MessageSummaryPeriod,
  SendTestEmailRequest
} from '@/api/types'

export interface EmailLogActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** The read-only email message log, its summary cards and the staff test send. */
export const useEmailLogStore = defineStore('emailLogs', () => {
  const logs = ref<EmailLog[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const summary = ref<MessageLogSummary | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<EmailLogListParams>({})

  async function fetchLogs(params: EmailLogListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await emailLogsApi.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })
      logs.value = response.results ?? []
      pagination.value = {
        count: response.count ?? logs.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the email log')
      logs.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchLogs({ page })
  }

  /**
   * Summary cards follow the list's `email_type`, `provider` and `search`
   * filters but ignore `status`, so choosing a status never zeroes the cards.
   */
  async function fetchSummary(period: MessageSummaryPeriod = '7d'): Promise<void> {
    const { email_type: emailType, provider, search } = filters.value
    try {
      summary.value = await emailLogsApi.summary({ period, email_type: emailType, provider, search })
    } catch {
      summary.value = null
    }
  }

  /** Queues one test email; the log row is the answer. */
  async function sendTest(data: SendTestEmailRequest): Promise<EmailLogActionResult<EmailLog>> {
    error.value = null
    try {
      const log = await emailLogsApi.sendTest(data)
      await fetchLogs({ page: pagination.value.page })
      await fetchSummary()
      return { success: true, result: log }
    } catch (err) {
      const message = formatApiError(err, 'Failed to queue the test email')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    logs,
    loading,
    error,
    summary,
    pagination,
    filters,
    fetchLogs,
    setPage,
    fetchSummary,
    sendTest
  }
})
