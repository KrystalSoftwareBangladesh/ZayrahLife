import { defineStore } from 'pinia'
import { ref } from 'vue'
import { emailTemplatesApi } from '@/api/email'
import { formatApiError } from '@/utils/apiErrors'
import type {
  EmailTemplate,
  EmailTemplateListParams,
  EmailTemplatePreview,
  EmailTemplatePreviewRequest,
  EmailTemplateRequest,
  EmailTemplateUpdateRequest
} from '@/api/types'

export interface TemplateActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

export const useEmailTemplateStore = defineStore('emailTemplates', () => {
  const templates = ref<EmailTemplate[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<EmailTemplateListParams>({})

  async function fetchTemplates(params: EmailTemplateListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await emailTemplatesApi.list({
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
      error.value = formatApiError(err, 'Failed to fetch email templates')
      templates.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchTemplates({ page })
  }

  async function createTemplate(data: EmailTemplateRequest): Promise<TemplateActionResult<EmailTemplate>> {
    error.value = null
    try {
      const template = await emailTemplatesApi.create(data)
      await fetchTemplates({ page: pagination.value.page })
      return { success: true, result: template }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateTemplate(id: number, data: EmailTemplateUpdateRequest): Promise<TemplateActionResult<EmailTemplate>> {
    error.value = null
    try {
      const template = await emailTemplatesApi.update(id, data)
      await fetchTemplates({ page: pagination.value.page })
      return { success: true, result: template }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** The backend soft-deletes templates. */
  async function removeTemplate(id: number): Promise<TemplateActionResult<void>> {
    error.value = null
    try {
      await emailTemplatesApi.remove(id)
      await fetchTemplates({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the template')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Renders the template for a sample customer; nothing is sent or saved. */
  async function previewTemplate(data: EmailTemplatePreviewRequest): Promise<TemplateActionResult<EmailTemplatePreview>> {
    error.value = null
    try {
      return { success: true, result: await emailTemplatesApi.preview(data) }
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
