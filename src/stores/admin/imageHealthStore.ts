import { defineStore } from 'pinia'
import { ref } from 'vue'
import { productImagesApi } from '@/api/productImages'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ProductImageList,
  ProductImageResolutionRecalcStatus,
  ProductImageSummary
} from '@/api/types'

/** Poll cadence/limit for the 202 background resolution run. */
const RECALC_POLL_INTERVAL_MS = 5_000
const RECALC_POLL_MAX_ATTEMPTS = 36

/** Rows per library page. */
const PAGE_SIZE = 20

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export interface ImageLibraryFilter {
  /** `true`/`false` = the library filter; `undefined` = any. */
  is_high_resolution?: boolean
  is_ratio_mismatch?: boolean
}

/**
 * Product-image health (issue #176): the `GET /product-images/summary/`
 * counters, the library rows behind them (`is_high_resolution` /
 * `is_ratio_mismatch` filters) and the resolution-recalculation run
 * (`POST /product-images/recalculate-resolution/`, 202 + `run_id`, polled
 * through `.../status/?run_id=`). State for `/admin/image-health`.
 */
export const useImageHealthStore = defineStore('imageHealth', () => {
  const summary = ref<ProductImageSummary | null>(null)
  const images = ref<ProductImageList[]>([])
  const pagination = ref({ page: 1, pageSize: PAGE_SIZE, count: 0 })
  const libraryFilter = ref<ImageLibraryFilter>({})

  const loading = ref(false)
  const summaryLoading = ref(false)
  const error = ref<string | null>(null)

  // ── Resolution recalculation run (202 + run_id) ──────────────
  const runId = ref<string | null>(null)
  const recalcStatus = ref<ProductImageResolutionRecalcStatus | null>(null)
  const recalcBusy = ref(false)
  const recalcNotice = ref<string | null>(null)
  let polling = false

  async function fetchSummary(): Promise<void> {
    summaryLoading.value = true
    try {
      summary.value = await productImagesApi.summary()
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the image summary')
      summary.value = null
    } finally {
      summaryLoading.value = false
    }
  }

  async function fetchImages(page = 1, filter: ImageLibraryFilter = libraryFilter.value): Promise<void> {
    loading.value = true
    error.value = null
    libraryFilter.value = filter
    try {
      const response = await productImagesApi.list({
        page,
        page_size: PAGE_SIZE,
        is_high_resolution: filter.is_high_resolution,
        is_ratio_mismatch: filter.is_ratio_mismatch
      })
      images.value = response.results ?? []
      pagination.value = {
        page,
        pageSize: PAGE_SIZE,
        count: response.count ?? images.value.length
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the image library')
      images.value = []
    } finally {
      loading.value = false
    }
  }

  /** Starts the 202 background run and polls its status until completion. */
  async function recalculateResolutions(): Promise<void> {
    error.value = null
    recalcNotice.value = null
    recalcBusy.value = true
    try {
      const run = await productImagesApi.recalculateResolution()
      runId.value = run.run_id
      recalcStatus.value = null
      recalcNotice.value = `Recalculation queued: ${run.queued} image(s) in ${run.batches} batch(es). Run id ${run.run_id}.`
      void pollRecalcStatus(run.run_id)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to start the resolution recalculation')
    } finally {
      recalcBusy.value = false
    }
  }

  /** One status read of the background run. */
  async function checkRecalcStatus(id: string): Promise<void> {
    try {
      recalcStatus.value = await productImagesApi.recalculateResolutionStatus(id)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to read the recalculation status')
    }
  }

  /** Bounded background poll; never throws and never blocks the caller. */
  async function pollRecalcStatus(id: string): Promise<void> {
    if (polling) return
    polling = true
    try {
      for (let attempt = 0; attempt < RECALC_POLL_MAX_ATTEMPTS; attempt += 1) {
        await delay(RECALC_POLL_INTERVAL_MS)
        await checkRecalcStatus(id)
        if (recalcStatus.value?.completed) {
          recalcNotice.value = `Recalculation finished: ${recalcStatus.value.updated} updated, ${recalcStatus.value.failed} failed of ${recalcStatus.value.total}.`
          await fetchSummary()
          await fetchImages(pagination.value.page)
          return
        }
      }
    } finally {
      polling = false
    }
  }

  function clearMessages(): void {
    error.value = null
    recalcNotice.value = null
  }

  return {
    summary,
    images,
    pagination,
    libraryFilter,
    loading,
    summaryLoading,
    error,
    runId,
    recalcStatus,
    recalcBusy,
    recalcNotice,
    fetchSummary,
    fetchImages,
    recalculateResolutions,
    checkRecalcStatus,
    clearMessages
  }
})

export default useImageHealthStore
