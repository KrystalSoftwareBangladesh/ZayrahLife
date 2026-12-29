import { defineStore } from 'pinia'
import { ref } from 'vue'
import { smsCampaignsApi, smsContactListsApi } from '@/api/sms'
import { customersApi } from '@/api/customers'
import { formatApiError } from '@/utils/apiErrors'
import type {
  MessageSummaryPeriod,
  SmsCampaign,
  SmsCampaignListParams,
  SmsCampaignPreview,
  SmsCampaignRequest,
  SmsCampaignSendRequest,
  SmsCampaignSendResult,
  SmsCampaignSummary,
  SmsCampaignUpdateRequest
} from '@/api/types'

export interface SmsSelectOption {
  value: string
  label: string
}

export interface SmsCampaignActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

export const useSmsCampaignStore = defineStore('smsCampaigns', () => {
  const campaigns = ref<SmsCampaign[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const summary = ref<SmsCampaignSummary | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<SmsCampaignListParams>({})

  /** Selection pickers for the campaign form. */
  const customerOptions = ref<SmsSelectOption[]>([])
  const contactListOptions = ref<SmsSelectOption[]>([])

  async function fetchCampaigns(params: SmsCampaignListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await smsCampaignsApi.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })
      campaigns.value = response.results ?? []
      pagination.value = {
        count: response.count ?? campaigns.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch SMS campaigns')
      campaigns.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchCampaigns({ page })
  }

  async function fetchSummary(period: MessageSummaryPeriod = '7d'): Promise<void> {
    try {
      summary.value = await smsCampaignsApi.summary(period)
    } catch {
      summary.value = null
    }
  }

  async function fetchCampaignDetail(id: number): Promise<SmsCampaign | null> {
    error.value = null
    try {
      return await smsCampaignsApi.getById(id)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load the campaign')
      return null
    }
  }

  async function loadCustomerOptions(search = ''): Promise<void> {
    try {
      const response = await customersApi.list({ search: search.trim() || undefined, page_size: 100 })
      customerOptions.value = (response.results ?? []).map(customer => ({
        value: String(customer.id),
        label: customer.full_name || customer.phone || `Customer #${customer.id}`
      }))
    } catch {
      customerOptions.value = []
    }
  }

  async function loadContactListOptions(): Promise<void> {
    try {
      const response = await smsContactListsApi.list({ page_size: 100 })
      contactListOptions.value = (response.results ?? []).map(list => ({
        value: String(list.id),
        label: `${list.name} (${list.contact_count})`
      }))
    } catch {
      contactListOptions.value = []
    }
  }

  async function createCampaign(data: SmsCampaignRequest): Promise<SmsCampaignActionResult<SmsCampaign>> {
    error.value = null
    try {
      const campaign = await smsCampaignsApi.create(data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateCampaign(id: number, data: SmsCampaignUpdateRequest): Promise<SmsCampaignActionResult<SmsCampaign>> {
    error.value = null
    try {
      const campaign = await smsCampaignsApi.update(id, data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function previewCampaign(id: number): Promise<SmsCampaignActionResult<SmsCampaignPreview>> {
    error.value = null
    try {
      return { success: true, result: await smsCampaignsApi.preview(id) }
    } catch (err) {
      const message = formatApiError(err, 'Failed to preview the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Sends now, or schedules with `scheduled_at`; the result carries the backend warnings. */
  async function sendCampaign(id: number, data: SmsCampaignSendRequest = {}): Promise<SmsCampaignActionResult<SmsCampaignSendResult>> {
    error.value = null
    try {
      const result = await smsCampaignsApi.send(id, data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to send the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function cancelCampaign(id: number): Promise<SmsCampaignActionResult<SmsCampaign>> {
    error.value = null
    try {
      const campaign = await smsCampaignsApi.cancel(id)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to cancel the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function testSendCampaign(id: number, phone: string): Promise<SmsCampaignActionResult<void>> {
    error.value = null
    try {
      await smsCampaignsApi.testSend(id, { phone })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to send the test SMS')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    campaigns,
    loading,
    error,
    summary,
    pagination,
    customerOptions,
    contactListOptions,
    fetchCampaigns,
    setPage,
    fetchSummary,
    fetchCampaignDetail,
    loadCustomerOptions,
    loadContactListOptions,
    createCampaign,
    updateCampaign,
    previewCampaign,
    sendCampaign,
    cancelCampaign,
    testSendCampaign
  }
})
