import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { cmsPagesApi, cmsPublicApi, cmsSectionTypesApi, cmsSectionsApi } from '@/api/cms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  CmsGlobalSectionCreateRequest,
  CmsGlobalSectionListRow,
  CmsPageCreateRequest,
  CmsPageDetail,
  CmsPageListRow,
  CmsPagePreviewTokenRequest,
  CmsPageRevision,
  CmsPageSectionWriteRequest,
  CmsPageUpdateRequest,
  CmsPreviewPage,
  CmsSectionTypeMeta
} from '@/api/types'

/** Lifecycle/CRUD results carry the message back to the calling modal. */
export interface CmsActionResult<T = void> {
  success: boolean
  error?: string
  result?: T
}

/** Derived display status — always from the backend fields, never re-derived from dates. */
export type CmsPageStatus = 'ARCHIVED' | 'LIVE' | 'CHANGES' | 'DRAFT'

export function statusOf(page: Pick<CmsPageListRow, 'live' | 'has_unpublished_changes' | 'archived_at'>): CmsPageStatus {
  if (page.archived_at) return 'ARCHIVED'
  if (page.live && page.has_unpublished_changes) return 'CHANGES'
  if (page.live) return 'LIVE'
  return 'DRAFT'
}

/**
 * Fallback catalogue matching the backend `SectionTypeEnum`; replaced by the
 * labels of `GET /api/v1/cms/section-types/` when that loads.
 */
export const CMS_SECTION_TYPES: Array<{ value: string; label: string }> = [
  { value: 'hero_banner', label: 'Hero banner' },
  { value: 'rich_text', label: 'Rich text' },
  { value: 'heading', label: 'Heading' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'image_with_text', label: 'Image with text' },
  { value: 'image_gallery', label: 'Image gallery' },
  { value: 'video', label: 'Video' },
  { value: 'product_collection', label: 'Product collection' },
  { value: 'product_slider', label: 'Product slider' },
  { value: 'category_collection', label: 'Category collection' },
  { value: 'brand_collection', label: 'Brand collection' },
  { value: 'testimonials', label: 'Testimonials' },
  { value: 'faq', label: 'FAQ' },
  { value: 'statistics', label: 'Statistics' },
  { value: 'call_to_action', label: 'Call to action' },
  { value: 'promotional_banner', label: 'Promotional banner' },
  { value: 'features', label: 'Features' },
  { value: 'announcement_marquee', label: 'Announcement marquee' },
  { value: 'contact_information', label: 'Contact information' },
  { value: 'embed', label: 'Embed' }
]

/** Client-side filters over the fetched rows — the API takes `search` only. */
export interface CmsPageTableFilters {
  status: '' | 'LIVE' | 'DRAFT' | 'CHANGES'
  archived: '' | 'active' | 'archived'
}

export const useAdminCmsPageStore = defineStore('adminCmsPages', () => {
  const pages = ref<CmsPageListRow[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<CmsPageTableFilters>({ status: '', archived: '' })
  const search = ref('')

  const detail = ref<CmsPageDetail | null>(null)
  const revisions = ref<CmsPageRevision[]>([])
  const globalSections = ref<CmsGlobalSectionListRow[]>([])
  const sectionTypes = ref<CmsSectionTypeMeta[]>([])

  const totalPages = computed(() => pagination.value.count)

  const visiblePages = computed(() =>
    pages.value.filter(page => {
      const status = statusOf(page)
      if (filters.value.archived === 'archived' && status !== 'ARCHIVED') return false
      if (filters.value.archived === 'active' && status === 'ARCHIVED') return false
      if (filters.value.status && status !== filters.value.status) return false
      return true
    })
  )

  const sectionTypeOptions = computed(() =>
    sectionTypes.value.length > 0
      ? sectionTypes.value.map(entry => ({ value: entry.type, label: entry.label }))
      : CMS_SECTION_TYPES
  )

  async function fetchPages(params: { page?: number; page_size?: number; search?: string } = {}): Promise<void> {
    loading.value = true
    error.value = null
    if (params.search !== undefined) search.value = params.search

    try {
      const response = await cmsPagesApi.list({
        search: search.value || undefined,
        page: params.page || pagination.value.page,
        page_size: params.page_size || pagination.value.pageSize
      })
      pages.value = response.results ?? []
      pagination.value = {
        count: response.count ?? pages.value.length,
        page: params.page || pagination.value.page,
        pageSize: params.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch pages')
      pages.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchPages({ page })
  }

  function setFilters(next: Partial<CmsPageTableFilters>): void {
    filters.value = { ...filters.value, ...next }
  }

  async function fetchPageDetail(id: number | string): Promise<CmsPageDetail | null> {
    error.value = null
    try {
      detail.value = await cmsPagesApi.getById(id)
      return detail.value
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load the page')
      return null
    }
  }

  async function createPage(data: CmsPageCreateRequest): Promise<CmsActionResult<CmsPageDetail>> {
    error.value = null
    try {
      const page = await cmsPagesApi.create(data)
      await fetchPages({ page: pagination.value.page })
      return { success: true, result: page }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the page')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updatePage(id: number | string, data: CmsPageUpdateRequest): Promise<CmsActionResult<CmsPageDetail>> {
    error.value = null
    try {
      const page = await cmsPagesApi.update(id, data)
      detail.value = page
      await fetchPages({ page: pagination.value.page })
      return { success: true, result: page }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the page')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removePage(id: number | string): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsPagesApi.remove(id)
      await fetchPages({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the page')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Runs one lifecycle action and keeps the open detail in sync. */
  async function runLifecycle(
    action: 'publish' | 'unpublish' | 'archive' | 'restore',
    id: number | string
  ): Promise<CmsActionResult<CmsPageDetail>> {
    error.value = null
    try {
      const page = await cmsPagesApi[action](id)
      if (detail.value && String(detail.value.id) === String(id)) detail.value = page
      await fetchPages({ page: pagination.value.page })
      return { success: true, result: page }
    } catch (err) {
      const message = formatApiError(err, `Failed to ${action} the page`)
      error.value = message
      return { success: false, error: message }
    }
  }

  async function fetchRevisions(id: number | string): Promise<void> {
    error.value = null
    try {
      revisions.value = await cmsPagesApi.revisions(id)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load the revision history')
      revisions.value = []
    }
  }

  /** `POST .../rollback/` with `{ revision_id }`. */
  async function rollbackPage(id: number | string, revisionId: number): Promise<CmsActionResult<CmsPageDetail>> {
    error.value = null
    try {
      const page = await cmsPagesApi.rollback(id, { revision_id: revisionId })
      detail.value = page
      await fetchPages({ page: pagination.value.page })
      return { success: true, result: page }
    } catch (err) {
      const message = formatApiError(err, 'Failed to roll the page back')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** `POST .../preview-token/` then `GET /api/v1/cms/public/preview/{token}/`. */
  async function previewPage(
    id: number | string,
    data: CmsPagePreviewTokenRequest = {}
  ): Promise<CmsActionResult<CmsPreviewPage>> {
    error.value = null
    try {
      const token = await cmsPagesApi.previewToken(id, data)
      const preview = await cmsPublicApi.getPreview(token.token)
      return { success: true, result: preview }
    } catch (err) {
      const message = formatApiError(err, 'Failed to build the preview')
      error.value = message
      return { success: false, error: message }
    }
  }

  // ── Composition rows ─────────────────────────────────────────

  /** Runs one composition-row mutation and refreshes the page detail (the composition's only read source). */
  async function runSectionOp(op: () => Promise<unknown>, pageId: number | string, failure: string): Promise<CmsActionResult> {
    error.value = null
    try {
      await op()
      await fetchPageDetail(pageId)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, failure)
      error.value = message
      return { success: false, error: message }
    }
  }

  const addSection = (pageId: number | string, data: CmsPageSectionWriteRequest) =>
    runSectionOp(() => cmsPagesApi.addSection(pageId, data), pageId, 'Failed to add the section')

  const updateSection = (pageId: number | string, sectionId: number, data: CmsPageSectionWriteRequest) =>
    runSectionOp(() => cmsPagesApi.updateSection(pageId, sectionId, data), pageId, 'Failed to update the section')

  const removeSection = (pageId: number | string, sectionId: number) =>
    runSectionOp(() => cmsPagesApi.removeSection(pageId, sectionId), pageId, 'Failed to delete the section')

  const duplicateSection = (pageId: number | string, sectionId: number) =>
    runSectionOp(() => cmsPagesApi.duplicateSection(pageId, sectionId), pageId, 'Failed to duplicate the section')

  const reorderSections = (pageId: number | string, order: number[]) =>
    runSectionOp(() => cmsPagesApi.reorderSections(pageId, { order }), pageId, 'Failed to reorder the sections')

  // ── Global sections (composition picker) ─────────────────────

  async function loadGlobalSections(): Promise<void> {
    try {
      globalSections.value = await cmsSectionsApi.list({ page_size: 100 })
    } catch {
      globalSections.value = []
    }
  }

  async function createGlobalSection(data: CmsGlobalSectionCreateRequest): Promise<CmsActionResult<number>> {
    error.value = null
    try {
      const section = await cmsSectionsApi.create(data)
      await loadGlobalSections()
      return { success: true, result: section.id }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the global section')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function loadSectionTypes(): Promise<void> {
    try {
      sectionTypes.value = await cmsSectionTypesApi.list()
    } catch {
      sectionTypes.value = []
    }
  }

  return {
    pages,
    loading,
    error,
    pagination,
    totalPages,
    filters,
    search,
    visiblePages,
    detail,
    revisions,
    globalSections,
    sectionTypeOptions,
    fetchPages,
    setPage,
    setFilters,
    fetchPageDetail,
    createPage,
    updatePage,
    removePage,
    runLifecycle,
    fetchRevisions,
    rollbackPage,
    previewPage,
    addSection,
    updateSection,
    removeSection,
    duplicateSection,
    reorderSections,
    loadGlobalSections,
    createGlobalSection,
    loadSectionTypes
  }
})
