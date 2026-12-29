import { defineStore } from 'pinia'
import { ref } from 'vue'
import { smsLogsApi } from '@/api/sms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  MessageLogSummary,
  MessageSummaryPeriod,
  SendTestSmsRequest,
  SmsLog,
  SmsLogListParams
} from '@/api/types'

export interface SmsLogActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** The read-only SMS message log, its summary cards, the staff test send and the delivery check. */
export const useSmsLogStore = defineStore('smsLogs', () => {
  const logs = ref<SmsLog[]>([])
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
  const filters = ref<SmsLogListParams>({})

  async function fetchLogs(params: SmsLogListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await smsLogsApi.list({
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
      error.value = formatApiError(err, 'Failed to fetch the SMS log')
      logs.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchLogs({ page })
  }

  /**
   * Summary cards follow the list's `campaign`, `sms_type`, `provider` and
   * `search` filters but ignore `status`, so choosing a status never zeroes
   * the cards.
   */
  async function fetchSummary(period: MessageSummaryPeriod = '7d'): Promise<void> {
    const { campaign, sms_type: smsType, provider, search } = filters.value
    try {
      summary.value = await smsLogsApi.summary({ period, campaign, sms_type: smsType, provider, search })
    } catch {
      summary.value = null
    }
  }

  /** Queues one test SMS; the log row is the answer. */
  async function sendTest(data: SendTestSmsRequest): Promise<SmsLogActionResult<SmsLog>> {
    error.value = null
    try {
      const log = await smsLogsApi.sendTest(data)
      await fetchLogs({ page: pagination.value.page })
      await fetchSummary()
      return { success: true, result: log }
    } catch (err) {
      const message = formatApiError(err, 'Failed to queue the test SMS')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Asks the gateway for this message's delivery report and stores it on the row. */
  async function checkStatus(id: number): Promise<SmsLogActionResult<SmsLog>> {
    error.value = null
    try {
      const log = await smsLogsApi.checkStatus(id)
      const index = logs.value.findIndex(row => row.id === id)
      if (index >= 0) logs.value.splice(index, 1, log)
      return { success: true, result: log }
    } catch (err) {
      const message = formatApiError(err, 'Failed to check the delivery status')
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
    sendTest,
    checkStatus
  }
})
