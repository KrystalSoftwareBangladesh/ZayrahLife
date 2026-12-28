import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { reviewsApi } from '@/api/reviews'
import { formatApiError } from '@/utils/apiErrors'
import type { AdminReview, AdminReviewListParams } from '@/api/types'

/** Review status keys for badges/filters (the API uses 1/2/3). */
export const REVIEW_STATUS = {
  PENDING: 1,
  APPROVED: 2,
  REJECTED: 3
} as const

export function reviewStatusKey(status: number | string): 'PENDING' | 'APPROVED' | 'REJECTED' {
  const value = typeof status === 'string' ? Number(status) : status
  if (value === REVIEW_STATUS.APPROVED) return 'APPROVED'
  if (value === REVIEW_STATUS.REJECTED) return 'REJECTED'
  return 'PENDING'
}

export const useAdminReviewStore = defineStore('adminReviews', () => {
  const reviews = ref<AdminReview[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<AdminReviewListParams>({})

  const totalReviews = computed(() => pagination.value.count)

  async function fetchReviews(params: AdminReviewListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await reviewsApi.listAll({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      reviews.value = response.results ?? []
      pagination.value = {
        count: response.count ?? reviews.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch reviews')
      reviews.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchReviews({ page })
  }

  async function approveReview(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await reviewsApi.approve(id)
      await fetchReviews({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to approve the review')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function rejectReview(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await reviewsApi.reject(id)
      await fetchReviews({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to reject the review')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    reviews,
    loading,
    error,
    pagination,
    totalReviews,
    fetchReviews,
    setPage,
    approveReview,
    rejectReview
  }
})
