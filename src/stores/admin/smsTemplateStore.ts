import { defineStore } from 'pinia'
import { ref } from 'vue'
import { smsTemplatesApi } from '@/api/sms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  SmsTemplate,
  SmsTemplateListParams,
  SmsTemplatePreview,
  SmsTemplatePreviewRequest,
  SmsTemplateRequest,
  SmsTemplateUpdateRequest
} from '@/api/types'

export interface SmsTemplateActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

export const useSmsTemplateStore = defineStore('smsTemplates', () => {
  const templates = ref<SmsTemplate[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<SmsTemplateListParams>({})

  async function fetchTemplates(params: SmsTemplateListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await smsTemplatesApi.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })
      templates.value = response.results ?? []
      pagination.value = {
        count: response.count ?? templates.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch SMS templates')
      templates.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchTemplates({ page })
  }

  async function createTemplate(data: SmsTemplateRequest): Promise<SmsTemplateActionResult<SmsTemplate>> {
    error.value = null
    try {
      const template = await smsTemplatesApi.create(data)
      await fetchTemplates({ page: pagination.value.page })
      return { success: true, result: template }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateTemplate(id: number, data: SmsTemplateUpdateRequest): Promise<SmsTemplateActionResult<SmsTemplate>> {
    error.value = null
    try {
      const template = await smsTemplatesApi.update(id, data)
      await fetchTemplates({ page: pagination.value.page })
      return { success: true, result: template }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** The backend soft-deletes templates. */
  async function removeTemplate(id: number): Promise<SmsTemplateActionResult<void>> {
    error.value = null
    try {
      await smsTemplatesApi.remove(id)
      await fetchTemplates({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Renders the body for a sample customer and reports its size; sends nothing. */
  async function previewTemplate(data: SmsTemplatePreviewRequest): Promise<SmsTemplateActionResult<SmsTemplatePreview>> {
    error.value = null
    try {
      return { success: true, result: await smsTemplatesApi.preview(data) }
    } catch (err) {
      const message = formatApiError(err, 'Failed to preview the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    templates,
    loading,
    error,
    pagination,
    fetchTemplates,
    setPage,
    createTemplate,
    updateTemplate,
    removeTemplate,
    previewTemplate
  }
})
