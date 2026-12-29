import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { cmsAuditApi } from '@/api/cms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  CmsAuditContentTypeKey,
  CmsAuditLogEntry,
  CmsAuditLogListParams
} from '@/api/types'

/** Rows per audit page (the endpoint paginates the merged, sorted window). */
const PAGE_SIZE = 25

export interface CmsAuditFilters {
  /** `YYYY-MM-DD` date inputs; converted to ISO for the API window. */
  start_date: string
  end_date: string
  action: string
  content_type: CmsAuditContentTypeKey | ''
}

const emptyFilters = (): CmsAuditFilters => ({
  start_date: '',
  end_date: '',
  action: '',
  content_type: ''
})

function startOf(date: string): string {
  return new Date(`${date}T00:00:00`).toISOString()
}

function endOf(date: string): string {
  return new Date(`${date}T23:59:59`).toISOString()
}

/**
 * CMS audit-log viewer state (issue #176): the merged activity feed behind
 * `GET /api/v1/cms/audit-logs/`. Server-side: date window, `action`,
 * `content_type` and pagination. The actor filter narrows the loaded page
 * client-side (the API exposes no actor parameter).
 */
export const useCmsAuditStore = defineStore('cmsAudit', () => {
  const entries = ref<CmsAuditLogEntry[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const pagination = ref({ page: 1, pageSize: PAGE_SIZE, count: 0 })
  const filters = ref<CmsAuditFilters>(emptyFilters())
  const actorQuery = ref('')

  /** Loaded rows narrowed by the actor filter (client-side, per page). */
  const visibleEntries = computed(() => {
    const actor = actorQuery.value.trim().toLowerCase()
    if (!actor) return entries.value
    return entries.value.filter(entry =>
      (entry.actor || '').toLowerCase().includes(actor)
    )
  })

  function buildParams(page: number): CmsAuditLogListParams {
    const current = filters.value
    return {
      page,
      page_size: PAGE_SIZE,
      start_date: current.start_date ? startOf(current.start_date) : undefined,
      end_date: current.end_date ? endOf(current.end_date) : undefined,
      action: current.action.trim() || undefined,
      content_type: current.content_type || undefined
    }
  }

  async function fetchLogs(page = 1): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await cmsAuditApi.list(buildParams(page))
      entries.value = response.results ?? []
      pagination.value = {
        page,
        pageSize: PAGE_SIZE,
        count: response.count ?? entries.value.length
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the CMS audit log')
      entries.value = []
    } finally {
      loading.value = false
    }
  }

  async function applyFilters(next: CmsAuditFilters): Promise<void> {
    if (next.start_date && next.end_date && next.start_date > next.end_date) {
      error.value = 'The start date must not be after the end date.'
      return
    }
    filters.value = { ...next }
    await fetchLogs(1)
  }

  async function clearFilters(): Promise<void> {
    filters.value = emptyFilters()
    actorQuery.value = ''
    await fetchLogs(1)
  }

  async function setPage(page: number): Promise<void> {
    await fetchLogs(page)
  }

  return {
    entries,
    visibleEntries,
    loading,
    error,
    pagination,
    filters,
    actorQuery,
    fetchLogs,
    applyFilters,
    clearFilters,
    setPage
  }
})

export default useCmsAuditStore
