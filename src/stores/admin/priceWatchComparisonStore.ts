import { defineStore } from 'pinia'
import { ref } from 'vue'
import { priceComparisonApi, productLinksApi } from '@/api/priceWatch'
import { formatApiError } from '@/utils/apiErrors'
import type {
  PriceComparison,
  PriceComparisonRow,
  PriceWatchSnapshot,
  PriceWatchSnapshotListParams
} from '@/api/types'

/**
 * A money value as the API renders it. DRF decimals arrive as strings;
 * `null` means "unknown" and stays `null` — a missing price is
 * displayed as `—`, never coerced to 0.
 */
export type MoneyValue = string | number | null

/** Keeps real values (including `0`) and maps missing ones to `null`. */
export function normalizeMoney(value: unknown): MoneyValue {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed === '' ? null : trimmed
  }
  return null
}

/** One competitor row as the comparison table renders it. */
export interface PriceComparisonRowView {
  competitorId: number
  competitorName: string
  linkId: number
  url: string
  status: PriceComparisonRow['status']
  /** `null` when there is no known price — rendered `—`, never 0. */
  price: MoneyValue
  regularPrice: MoneyValue
  currency: string
  httpStatus: number | null
  fetchedAt: string | null
  isStale: boolean
  isPaused: boolean
  /** Backend-computed deltas, passed through untouched. */
  delta: MoneyValue
  deltaPercent: MoneyValue
}

export interface PriceComparisonView {
  productId: number
  productName: string
  productSlug: string
  ourPrice: MoneyValue
  competitors: PriceComparisonRowView[]
}

/**
 * Maps the comparison payload into the table view model. The deltas
 * are backend arithmetic and are never recalculated here, and a
 * missing price stays missing (`null`, rendered `—`).
 */
export function mapComparison(payload: PriceComparison): PriceComparisonView {
  return {
    productId: payload.product_id,
    productName: payload.product_name,
    productSlug: payload.product_slug,
    ourPrice: normalizeMoney(payload.our_price),
    competitors: (payload.competitors ?? []).map((row: PriceComparisonRow) => ({
      competitorId: row.competitor_id,
      competitorName: row.competitor,
      linkId: row.link_id,
      url: row.url,
      status: row.status ?? null,
      price: normalizeMoney(row.price),
      regularPrice: normalizeMoney(row.regular_price),
      currency: row.currency,
      httpStatus: row.http_status ?? null,
      fetchedAt: row.fetched_at ?? null,
      isStale: row.is_stale,
      isPaused: row.is_paused,
      delta: normalizeMoney(row.delta),
      deltaPercent: normalizeMoney(row.delta_percent)
    }))
  }
}

/** One snapshot row of the fetch history view. */
export interface PriceSnapshotView {
  id: number
  status: PriceWatchSnapshot['status']
  /** `null` when the attempt recorded no price — rendered `—`, never 0. */
  price: MoneyValue
  regularPrice: MoneyValue
  currency: string
  httpStatus: number | null
  errorMessage: string | null
  fetchedAt: string
}

export function mapSnapshot(snapshot: PriceWatchSnapshot): PriceSnapshotView {
  return {
    id: snapshot.id,
    status: snapshot.status,
    price: normalizeMoney(snapshot.price),
    regularPrice: normalizeMoney(snapshot.regular_price),
    currency: snapshot.currency,
    httpStatus: snapshot.http_status ?? null,
    errorMessage: snapshot.error_message ?? null,
    fetchedAt: snapshot.fetched_at
  }
}

/**
 * Price intelligence views: the per-product comparison and one link's
 * snapshot history. Both are read-only data.
 */
export const useAdminPriceWatchComparisonStore = defineStore('adminPriceWatchComparison', () => {
  // ── Comparison ────────────────────────────────────────────────
  const comparison = ref<PriceComparisonView | null>(null)
  const comparisonLoading = ref(false)
  const comparisonError = ref<string | null>(null)

  async function fetchComparison(productId: number): Promise<void> {
    comparisonLoading.value = true
    comparisonError.value = null
    try {
      const payload = await priceComparisonApi.getForProduct(productId)
      comparison.value = mapComparison(payload)
    } catch (err) {
      comparison.value = null
      comparisonError.value = formatApiError(err, 'Failed to fetch the price comparison')
    } finally {
      comparisonLoading.value = false
    }
  }

  function clearComparison(): void {
    comparison.value = null
    comparisonError.value = null
  }

  // ── Snapshot history (one link) ───────────────────────────────
  const snapshots = ref<PriceSnapshotView[]>([])
  const snapshotsLoading = ref(false)
  const snapshotsError = ref<string | null>(null)
  const snapshotsState = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false
  })
  let snapshotsLinkId: number | null = null

  async function fetchSnapshots(linkId: number, params: PriceWatchSnapshotListParams = {}): Promise<void> {
    snapshotsLoading.value = true
    snapshotsError.value = null
    const page = params.page ?? 1
    if (page === 1) {
      snapshotsLinkId = linkId
      snapshots.value = []
    }

    try {
      const response = await productLinksApi.snapshots(linkId, {
        page,
        page_size: params.page_size ?? snapshotsState.value.pageSize
      })
      const mapped = (response.results ?? []).map(mapSnapshot)
      snapshots.value = page === 1 ? mapped : [...snapshots.value, ...mapped]
      snapshotsState.value = {
        count: response.count ?? snapshots.value.length,
        page,
        pageSize: params.page_size ?? snapshotsState.value.pageSize,
        hasNext: !!response.next
      }
    } catch (err) {
      snapshotsError.value = formatApiError(err, 'Failed to fetch the price history')
    } finally {
      snapshotsLoading.value = false
    }
  }

  function loadMoreSnapshots(): void {
    if (!snapshotsState.value.hasNext || snapshotsLinkId === null) return
    void fetchSnapshots(snapshotsLinkId, { page: snapshotsState.value.page + 1 })
  }

  function clearSnapshots(): void {
    snapshots.value = []
    snapshotsError.value = null
    snapshotsState.value = { count: 0, page: 1, pageSize: 20, hasNext: false }
    snapshotsLinkId = null
  }

  return {
    comparison,
    comparisonLoading,
    comparisonError,
    fetchComparison,
    clearComparison,
    snapshots,
    snapshotsLoading,
    snapshotsError,
    snapshotsState,
    fetchSnapshots,
    loadMoreSnapshots,
    clearSnapshots
  }
})
