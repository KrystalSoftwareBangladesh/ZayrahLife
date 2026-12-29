import { defineStore } from 'pinia'
import { ref } from 'vue'
import { requestLogsApi } from '@/api/requestLogs'
import { inventoryApi } from '@/api/inventory'
import { productImagesApi } from '@/api/productImages'
import { formatApiError } from '@/utils/apiErrors'
import type {
  InventoryMovement,
  InventoryMovementListParams,
  ProductImageBulkOptimization,
  ProductImageResolutionRecalcStatus,
  RequestLog,
  RequestLogDetail,
  RequestLogListParams
} from '@/api/types'

export interface SystemActionResult {
  success: boolean
  error?: string
  message?: string
}

interface ListState<TParams> {
  count: number
  page: number
  pageSize: number
  hasNext: boolean
  hasPrevious: boolean
  /** Accumulated query params; a `Partial` because the bags are all-optional. */
  filters: Partial<TParams>
}

function emptyListState<TParams>(): ListState<TParams> {
  return {
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false,
    filters: {}
  }
}

async function loadPage<T, TParams extends { page?: number; page_size?: number }>(
  fetchPage: (_params: Partial<TParams> & { page: number; page_size: number }) => Promise<{
    count?: number
    next?: string | null
    previous?: string | null
    results?: T[]
  }>,
  state: { value: ListState<TParams> },
  rows: { value: T[] },
  error: { value: string | null },
  fallbackMessage: string,
  params?: TParams
): Promise<void> {
  error.value = null
  state.value.filters = { ...state.value.filters, ...params }

  try {
    const merged = state.value.filters
    const page = merged.page || state.value.page
    const pageSize = merged.page_size || state.value.pageSize
    const response = await fetchPage({ ...merged, page, page_size: pageSize })

    rows.value = response.results ?? []
    state.value = {
      count: response.count ?? rows.value.length,
      page,
      pageSize,
      hasNext: !!response.next,
      hasPrevious: !!response.previous,
      filters: merged
    }
  } catch (err) {
    error.value = formatApiError(err, fallbackMessage)
    rows.value = []
  }
}

/** Read-only request log viewer state (`/admin/request-logs`). */
export const useAdminRequestLogStore = defineStore('adminRequestLogs', () => {
  const logs = ref<RequestLog[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref<ListState<RequestLogListParams>>(emptyListState<RequestLogListParams>())

  const detail = ref<RequestLogDetail | null>(null)
  const detailLoading = ref(false)
  const detailError = ref<string | null>(null)

  async function fetchLogs(params: RequestLogListParams = {}): Promise<void> {
    loading.value = true
    await loadPage(requestLogsApi.list, pagination, logs, error, 'Failed to fetch request logs', params)
    loading.value = false
  }

  function setPage(page: number): void {
    void fetchLogs({ page })
  }

  /** Loads one log; payload fields arrive only with their permissions. */
  async function fetchDetail(id: number): Promise<void> {
    detailLoading.value = true
    detailError.value = null
    detail.value = null
    try {
      detail.value = await requestLogsApi.getById(id)
    } catch (err) {
      detailError.value = formatApiError(err, 'Failed to load the request log')
    } finally {
      detailLoading.value = false
    }
  }

  function clearDetail(): void {
    detail.value = null
    detailError.value = null
  }

  return {
    logs,
    loading,
    error,
    pagination,
    detail,
    detailLoading,
    detailError,
    fetchLogs,
    setPage,
    fetchDetail,
    clearDetail
  }
})

/** Read-only inventory movement list state (system tools tab). */
export const useAdminInventoryMovementStore = defineStore('adminInventoryMovements', () => {
  const movements = ref<InventoryMovement[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref<ListState<InventoryMovementListParams>>(emptyListState<InventoryMovementListParams>())

  async function fetchMovements(params: InventoryMovementListParams = {}): Promise<void> {
    loading.value = true
    await loadPage(inventoryApi.listMovements, pagination, movements, error, 'Failed to fetch inventory movements', params)
    loading.value = false
  }

  function setPage(page: number): void {
    void fetchMovements({ page })
  }

  return {
    movements,
    loading,
    error,
    pagination,
    fetchMovements,
    setPage
  }
})

/** Poll cadence/limit for the 202 background resolution run. */
const RECALC_POLL_INTERVAL_MS = 5_000
const RECALC_POLL_MAX_ATTEMPTS = 36

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Product-image maintenance actions (system tools): the bulk optimizer
 * (`POST /product-images/bulk-optimize/?ids=`) and the background
 * resolution recalculation (`POST /product-images/recalculate-resolution/`,
 * 202 + `run_id`), which is polled until it reports completion.
 */
export const useAdminImageMaintenanceStore = defineStore('adminImageMaintenance', () => {
  const busy = ref(false)
  const notice = ref<string | null>(null)
  const error = ref<string | null>(null)
  const recalcStatus = ref<ProductImageResolutionRecalcStatus | null>(null)
  let polling = false

  /** Optimizes up to 100 images by ID; per-image failures do not abort. */
  async function bulkOptimize(ids: number[]): Promise<SystemActionResult & { result?: ProductImageBulkOptimization }> {
    error.value = null
    if (ids.length === 0) {
      const message = 'There are no images to optimize.'
      error.value = message
      return { success: false, error: message }
    }

    busy.value = true
    try {
      const result = await productImagesApi.bulkOptimize(ids.slice(0, 100))
      const message = `Optimized ${result.optimized}, skipped ${result.skipped}, failed ${result.failed} of ${result.total}.`
      notice.value = message
      return { success: true, message, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to optimize images')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Starts the 202 background run and polls its status until it completes. */
  async function recalculateResolutions(): Promise<SystemActionResult> {
    error.value = null
    busy.value = true
    try {
      const run = await productImagesApi.recalculateResolution()
      const message = `Resolution recalculation queued (${run.queued} image(s) in ${run.batches} batch(es)).`
      notice.value = message
      void pollRecalcStatus(run.run_id)
      return { success: true, message }
    } catch (err) {
      const message = formatApiError(err, 'Failed to start the resolution recalculation')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** One status read of the background run. */
  async function checkRecalcStatus(runId: string): Promise<void> {
    try {
      recalcStatus.value = await productImagesApi.recalculateResolutionStatus(runId)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to read the recalculation status')
    }
  }

  /** Bounded background poll; never throws and never blocks the caller. */
  async function pollRecalcStatus(runId: string): Promise<void> {
    if (polling) return
    polling = true
    try {
      for (let attempt = 0; attempt < RECALC_POLL_MAX_ATTEMPTS; attempt += 1) {
        await delay(RECALC_POLL_INTERVAL_MS)
        await checkRecalcStatus(runId)
        if (recalcStatus.value?.completed) {
          notice.value = `Resolution recalculation finished: ${recalcStatus.value.updated} updated, ${recalcStatus.value.failed} failed of ${recalcStatus.value.total}.`
          return
        }
      }
    } finally {
      polling = false
    }
  }

  function clearMessages(): void {
    notice.value = null
    error.value = null
  }

  return {
    busy,
    notice,
    error,
    recalcStatus,
    bulkOptimize,
    recalculateResolutions,
    checkRecalcStatus,
    clearMessages
  }
})
