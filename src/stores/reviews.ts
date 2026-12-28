import { defineStore } from 'pinia'
import { ref } from 'vue'
import { reviewsApi } from '@/api/reviews'
import { useAuthStore } from '@/stores/auth'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ProductReview,
  ProductReviewSummary,
  ReviewCreateRequest,
  ReviewEligibility
} from '@/api/types'

const PAGE_SIZE = 10

export const useReviewStore = defineStore('reviews', () => {
  const summary = ref<ProductReviewSummary | null>(null)
  const reviews = ref<ProductReview[]>([])
  const total = ref(0)
  const page = ref(1)
  const eligibility = ref<ReviewEligibility | null>(null)
  const loading = ref(false)
  const submitting = ref(false)
  const error = ref<string | null>(null)
  const submitMessage = ref<string | null>(null)

  const hasMore = () => reviews.value.length < total.value

  /** Loads the summary, the first reviews page and (when signed in) the eligibility. */
  async function load(productId: number | string): Promise<void> {
    loading.value = true
    error.value = null
    page.value = 1

    try {
      const [summaryResponse, listResponse] = await Promise.all([
        reviewsApi.summary(productId),
        reviewsApi.list(productId, { page: 1, page_size: PAGE_SIZE })
      ])
      summary.value = summaryResponse
      reviews.value = listResponse.results ?? []
      total.value = listResponse.count ?? reviews.value.length

      eligibility.value = null
      if (useAuthStore().isAuthenticated) {
        try {
          eligibility.value = await reviewsApi.eligibility(productId)
        } catch {
          eligibility.value = null
        }
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load reviews')
    } finally {
      loading.value = false
    }
  }

  async function loadMore(productId: number | string): Promise<void> {
    if (loading.value || !hasMore()) return

    loading.value = true
    try {
      const nextPage = page.value + 1
      const response = await reviewsApi.list(productId, { page: nextPage, page_size: PAGE_SIZE })
      reviews.value = [...reviews.value, ...(response.results ?? [])]
      total.value = response.count ?? reviews.value.length
      page.value = nextPage
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load more reviews')
    } finally {
      loading.value = false
    }
  }

  /**
   * Submits a review. It is created Pending and only public after moderation;
   * the eligibility is refreshed so the form disappears on the next render.
   */
  async function submit(
    productId: number | string,
    payload: Omit<ReviewCreateRequest, 'product'>
  ): Promise<{ success: boolean; error?: string }> {
    submitting.value = true
    error.value = null
    submitMessage.value = null

    try {
      await reviewsApi.create({ product: Number(productId), ...payload })
      submitMessage.value = 'Thank you! Your review is pending moderation and will appear once approved.'
      await load(productId)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to submit the review')
      error.value = message
      return { success: false, error: message }
    } finally {
      submitting.value = false
    }
  }

  function reset(): void {
    summary.value = null
    reviews.value = []
    total.value = 0
    page.value = 1
    eligibility.value = null
    error.value = null
    submitMessage.value = null
  }

  return {
    summary,
    reviews,
    total,
    eligibility,
    loading,
    submitting,
    error,
    submitMessage,
    hasMore,
    load,
    loadMore,
    submit,
    reset
  }
})
