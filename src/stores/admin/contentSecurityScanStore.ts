import { defineStore } from 'pinia'
import { ref } from 'vue'
import { contentSecurityApi } from '@/api/contentSecurity'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ContentScanDetail,
  ContentScanListParams,
  ContentScanListRow,
  ContentScanRunRequest,
  ContentScanRunResult
} from '@/api/types'

/**
 * Content scan results and scan runs (`/api/v1/content-security/scans/`).
 *
 * A scan is a detection record: runs are started with `runScan` (OBJECT,
 * CONTENT_TYPE or ALL), and one target can be re-scanned with `rescan`
 * after rule changes. Bulk runs answer with counters only; their rows are
 * read back through `fetchScans`.
 */
export const useAdminContentSecurityScanStore = defineStore('adminContentSecurityScans', () => {
  const scans = ref<ContentScanListRow[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<ContentScanListParams>({})

  const currentScan = ref<ContentScanDetail | null>(null)
  const detailLoading = ref(false)
  const detailError = ref<string | null>(null)

  const runLoading = ref(false)
  const runError = ref<string | null>(null)
  const runResult = ref<ContentScanRunResult | null>(null)

  async function fetchScans(params: ContentScanListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await contentSecurityApi.scans.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      scans.value = response.results ?? []
      pagination.value = {
        count: response.count ?? scans.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch scans')
      scans.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchScans({ page })
  }

  async function refresh(): Promise<void> {
    await fetchScans({ page: pagination.value.page })
  }

  /** Loads one scan with its findings. */
  async function loadScan(id: number): Promise<void> {
    detailLoading.value = true
    detailError.value = null
    try {
      currentScan.value = await contentSecurityApi.scans.getById(id)
    } catch (err) {
      currentScan.value = null
      detailError.value = formatApiError(err, 'Failed to load the scan')
    } finally {
      detailLoading.value = false
    }
  }

  function clearCurrentScan(): void {
    currentScan.value = null
    detailError.value = null
  }

  /**
   * Starts a scan run. The counters land in `runResult`; OBJECT runs also
   * carry their scan rows there, while bulk runs are read back from the list.
   */
  async function runScan(
    data: ContentScanRunRequest
  ): Promise<{ success: boolean; error?: string }> {
    runLoading.value = true
    runError.value = null
    runResult.value = null
    try {
      runResult.value = await contentSecurityApi.scans.run(data)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to run the scan')
      runError.value = message
      return { success: false, error: message }
    } finally {
      runLoading.value = false
    }
  }

  /** Re-runs the scanner over one scan's target and patches the open detail. */
  async function rescan(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      const refreshed = await contentSecurityApi.scans.rescan(id)
      if (currentScan.value?.id === refreshed.id) {
        currentScan.value = refreshed
      }
      const row = scans.value.find(scan => scan.id === refreshed.id)
      if (row) {
        row.status = refreshed.status
        row.risk_score = refreshed.risk_score
        row.finding_count = refreshed.findings.length
        row.scanned_at = refreshed.scanned_at
        row.scanner_version = refreshed.scanner_version
      }
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to rescan')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    scans,
    loading,
    error,
    pagination,
    filters,
    currentScan,
    detailLoading,
    detailError,
    runLoading,
    runError,
    runResult,
    fetchScans,
    setPage,
    refresh,
    loadScan,
    clearCurrentScan,
    runScan,
    rescan
  }
})
