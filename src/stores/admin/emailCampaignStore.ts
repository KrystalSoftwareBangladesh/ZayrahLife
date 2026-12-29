import { defineStore } from 'pinia'
import { ref } from 'vue'
import { emailCampaignsApi, emailContactListsApi } from '@/api/email'
import { customersApi } from '@/api/customers'
import { formatApiError } from '@/utils/apiErrors'
import type {
  EmailCampaign,
  EmailCampaignListParams,
  EmailCampaignPreview,
  EmailCampaignRequest,
  EmailCampaignSendRequest,
  EmailCampaignSendResult,
  EmailCampaignSummary,
  EmailCampaignUpdateRequest,
  MessageSummaryPeriod
} from '@/api/types'

export interface SelectOption {
  value: string
  label: string
}

export interface CampaignActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

export const useEmailCampaignStore = defineStore('emailCampaigns', () => {
  const campaigns = ref<EmailCampaign[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const summary = ref<EmailCampaignSummary | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<EmailCampaignListParams>({})

  /** Selection pickers for the campaign form. */
  const customerOptions = ref<SelectOption[]>([])
  const contactListOptions = ref<SelectOption[]>([])

  async function fetchCampaigns(params: EmailCampaignListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await emailCampaignsApi.list({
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
      error.value = formatApiError(err, 'Failed to fetch email campaigns')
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
      summary.value = await emailCampaignsApi.summary(period)
    } catch {
      summary.value = null
    }
  }

  async function fetchCampaignDetail(id: number): Promise<EmailCampaign | null> {
    error.value = null
    try {
      return await emailCampaignsApi.getById(id)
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
        label: customer.full_name || customer.email || `Customer #${customer.id}`
      }))
    } catch {
      customerOptions.value = []
    }
  }

  async function loadContactListOptions(): Promise<void> {
    try {
      const response = await emailContactListsApi.list({ page_size: 100 })
      contactListOptions.value = (response.results ?? []).map(list => ({
        value: String(list.id),
        label: `${list.name} (${list.contact_count})`
      }))
    } catch {
      contactListOptions.value = []
    }
  }

  async function createCampaign(data: EmailCampaignRequest): Promise<CampaignActionResult<EmailCampaign>> {
    error.value = null
    try {
      const campaign = await emailCampaignsApi.create(data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateCampaign(id: number, data: EmailCampaignUpdateRequest): Promise<CampaignActionResult<EmailCampaign>> {
    error.value = null
    try {
      const campaign = await emailCampaignsApi.update(id, data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function previewCampaign(id: number): Promise<CampaignActionResult<EmailCampaignPreview>> {
    error.value = null
    try {
      return { success: true, result: await emailCampaignsApi.preview(id) }
    } catch (err) {
      const message = formatApiError(err, 'Failed to preview the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Sends now, or schedules with `scheduled_at`; the result carries the backend warnings. */
  async function sendCampaign(id: number, data: EmailCampaignSendRequest = {}): Promise<CampaignActionResult<EmailCampaignSendResult>> {
    error.value = null
    try {
      const result = await emailCampaignsApi.send(id, data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to send the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function cancelCampaign(id: number): Promise<CampaignActionResult<EmailCampaign>> {
    error.value = null
    try {
      const campaign = await emailCampaignsApi.cancel(id)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to cancel the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function testSendCampaign(id: number, email: string): Promise<CampaignActionResult<void>> {
    error.value = null
    try {
      await emailCampaignsApi.testSend(id, { email })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to send the test email')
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
