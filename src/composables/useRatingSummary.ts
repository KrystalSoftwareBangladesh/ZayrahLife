import { computed, ref, shallowRef, watch, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { getSummaryCached, seedSummaryCache } from '@/api/reviews'
import type { EmbeddedRatingSummary, ProductReviewSummary } from '@/api/types'

/** Storefront-friendly rating summary; `null` means "not known yet / ever". */
export interface RatingSummary {
  averageRating: number
  reviewCount: number
}

/**
 * A summary is only "known" when it carries a real positive review count and
 * a real average. Zero-filled fields (the mapped view model ships
 * `rating: 0, reviewCount: 0` placeholders) and missing fields both mean
 * unknown — never render zeros as a rating.
 */
export function toRatingSummary(summary: ProductReviewSummary | null | undefined): RatingSummary | null {
  const count = summary?.total_reviews
  const average = summary?.average_rating
  if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) return null
  if (typeof average !== 'number' || !Number.isFinite(average) || average <= 0) return null
  return { averageRating: average, reviewCount: count }
}

/** Normalises embedded payload fields (raw or mapped naming), or `null`. */
function fromEmbedded(embedded: EmbeddedRatingSummary | null | undefined): ProductReviewSummary | null {
  if (!embedded) return null
  const average = embedded.average_rating ?? embedded.rating ?? null
  const count = embedded.total_reviews ?? embedded.reviewCount ?? null
  const normalized = toRatingSummary({ average_rating: average, total_reviews: count ?? 0 })
  return normalized
    ? { average_rating: normalized.averageRating, total_reviews: normalized.reviewCount }
    : null
}

/**
 * Cached rating-summary loader for product cards.
 *
 * Prefers rating fields embedded in the product payload (when present) and
 * otherwise loads `review-summary` through the session cache in
 * `src/api/reviews.ts` — one deduplicated request per product id. Ratings may
 * fill in as the summaries arrive; until then (and on any unknown) `summary`
 * stays `null` so callers render nothing rather than a fake row.
 */
export function useRatingSummary(
  productId: MaybeRefOrGetter<number | string | null | undefined>,
  embedded?: MaybeRefOrGetter<EmbeddedRatingSummary | null | undefined>
): { summary: ComputedRef<RatingSummary | null>; loading: Ref<boolean> } {
  const raw = shallowRef<ProductReviewSummary | null>(null)
  const loading = ref(false)
  let token = 0

  const load = async (): Promise<void> => {
    const current = ++token
    const id = toValue(productId)
    if (id === null || id === undefined || id === '') {
      raw.value = null
      loading.value = false
      return
    }

    const embeddedSummary = fromEmbedded(toValue(embedded))
    if (embeddedSummary) {
      seedSummaryCache(id, embeddedSummary)
      if (current === token) {
        raw.value = embeddedSummary
        loading.value = false
      }
      return
    }

    loading.value = true
    const summary = await getSummaryCached(id)
    if (current !== token) return
    raw.value = summary
    loading.value = false
  }

  watch(() => [toValue(productId), toValue(embedded)], load, { immediate: true })

  return {
    summary: computed(() => toRatingSummary(raw.value)),
    loading
  }
}

export default useRatingSummary
