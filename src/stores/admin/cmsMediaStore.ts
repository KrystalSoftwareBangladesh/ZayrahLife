import { defineStore } from 'pinia'
import { ref } from 'vue'
import { cmsMediaApi } from '@/api/cms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  CmsDocumentCreateRequest,
  CmsDocumentListRow,
  CmsDocumentUpdateRequest,
  CmsImageCreateRequest,
  CmsImageListRow,
  CmsImageUpdateRequest,
  CmsMediaConfig
} from '@/api/types'
import type { CmsActionResult } from './cmsPageStore'

/** Human-readable byte size for upload hints and the library table. */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** The config's extension lists are free-form (`unknown`); normalize both shapes. */
export function normalizeExtensions(value: unknown): string[] {
  const raw = Array.isArray(value)
    ? value.map(entry => String(entry))
    : typeof value === 'string'
      ? value.split(/[,\s]+/).filter(Boolean)
      : []
  return raw.map(entry => entry.replace(/^\./, '').toLowerCase())
}

function fileExtension(name: string): string {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/)
  return match ? match[1] : ''
}

/**
 * Readable pre-flight validation (size/format) against
 * `GET /api/v1/cms/media-config/`; dependency conflicts are surfaced from the
 * server error on delete instead.
 */
export function validateUpload(file: File, kind: 'image' | 'document', config: CmsMediaConfig | null): string | null {
  if (!config) return null
  const maxSize = kind === 'image' ? config.max_image_upload_size : config.max_document_upload_size
  if (maxSize > 0 && file.size > maxSize) {
    return `The file is too large (${formatFileSize(file.size)}) — the maximum is ${formatFileSize(maxSize)}`
  }
  const allowed = normalizeExtensions(kind === 'image' ? config.allowed_image_extensions : config.allowed_document_extensions)
  const extension = fileExtension(file.name)
  if (allowed.length > 0 && extension && !allowed.includes(extension)) {
    return `.${extension} files are not allowed — use ${allowed.map(entry => `.${entry}`).join(', ')}`
  }
  return null
}

export const useAdminCmsMediaStore = defineStore('adminCmsMedia', () => {
  const images = ref<CmsImageListRow[]>([])
  const documents = ref<CmsDocumentListRow[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const config = ref<CmsMediaConfig | null>(null)
  const pagination = ref({
    images: { count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false },
    documents: { count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false }
  })

  async function fetchImages(params: { page?: number } = {}): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await cmsMediaApi.listImages({
        page: params.page || pagination.value.images.page,
        page_size: pagination.value.images.pageSize
      })
      images.value = response.results ?? []
      pagination.value.images = {
        count: response.count ?? images.value.length,
        page: params.page || pagination.value.images.page,
        pageSize: pagination.value.images.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch images')
      images.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchDocuments(params: { page?: number } = {}): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await cmsMediaApi.listDocuments({
        page: params.page || pagination.value.documents.page,
        page_size: pagination.value.documents.pageSize
      })
      documents.value = response.results ?? []
      pagination.value.documents = {
        count: response.count ?? documents.value.length,
        page: params.page || pagination.value.documents.page,
        pageSize: pagination.value.documents.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch documents')
      documents.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchConfig(): Promise<void> {
    try {
      config.value = await cmsMediaApi.getMediaConfig()
    } catch {
      config.value = null
    }
  }

  /** Multipart create; the payload is assembled by the API module's `toFormData`. */
  async function createImage(data: CmsImageCreateRequest): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsMediaApi.createImage(data)
      await fetchImages({ page: 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to upload the image')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateImage(id: number, data: CmsImageUpdateRequest): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsMediaApi.updateImage(id, data)
      await fetchImages({ page: pagination.value.images.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the image')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Dependency refusals come back as 400s and are surfaced verbatim. */
  async function removeImage(id: number): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsMediaApi.removeImage(id)
      await fetchImages({ page: pagination.value.images.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the image')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function createDocument(data: CmsDocumentCreateRequest): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsMediaApi.createDocument(data)
      await fetchDocuments({ page: 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to upload the document')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateDocument(id: number, data: CmsDocumentUpdateRequest): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsMediaApi.updateDocument(id, data)
      await fetchDocuments({ page: pagination.value.documents.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the document')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removeDocument(id: number): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsMediaApi.removeDocument(id)
      await fetchDocuments({ page: pagination.value.documents.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the document')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    images,
    documents,
    loading,
    error,
    config,
    pagination,
    fetchImages,
    fetchDocuments,
    fetchConfig,
    createImage,
    updateImage,
    removeImage,
    createDocument,
    updateDocument,
    removeDocument
  }
})
