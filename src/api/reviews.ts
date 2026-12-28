import http from './http'
import type {
  AdminReview,
  AdminReviewListParams,
  PaginatedResponse,
  ProductReview,
  ProductReviewSummary,
  ReviewCreateRequest,
  ReviewEligibility
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

export const reviewsApi = {
  /** Approved reviews plus the caller's own pending one. */
  async list(productId: number | string, params: { page?: number; page_size?: number } = {}): Promise<PaginatedResponse<ProductReview>> {
    return http.get<PaginatedResponse<ProductReview>>(`/api/v1/products/${productId}/reviews/${buildQuery(params)}`)
  },

  /** Approved reviews only; the product payload carries no rating fields. */
  async summary(productId: number | string): Promise<ProductReviewSummary> {
    return http.get<ProductReviewSummary>(`/api/v1/products/${productId}/review-summary/`)
  },

  /** Authenticated: whether the caller may review this product, and why not. */
  async eligibility(productId: number | string): Promise<ReviewEligibility> {
    return http.get<ReviewEligibility>(`/api/v1/products/${productId}/review-eligibility/`)
  },

  /** Creates a Pending review; public only after moderation. */
  async create(data: ReviewCreateRequest): Promise<ProductReview> {
    return http.post<ProductReview>('/api/v1/reviews/', data)
  },

  // ── Admin moderation ──────────────────────────────────────────

  /** Admin review list (soft-deleted rows excluded). */
  async listAll(params: AdminReviewListParams = {}): Promise<PaginatedResponse<AdminReview>> {
    return http.get<PaginatedResponse<AdminReview>>(`/api/v1/reviews/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<AdminReview> {
    return http.get<AdminReview>(`/api/v1/reviews/${id}/`)
  },

  /** Approves a review (refused when the customer has a newer active review). */
  async approve(id: number): Promise<{ detail?: string }> {
    return http.post<{ detail?: string }>(`/api/v1/reviews/${id}/approve/`)
  },

  /** Rejects a review; the customer may then submit a new one. */
  async reject(id: number): Promise<{ detail?: string }> {
    return http.post<{ detail?: string }>(`/api/v1/reviews/${id}/reject/`)
  }
}

// ── Rating summary cache (issue #85) ────────────────────────────

const summaryCache = new Map<string, ProductReviewSummary | null>()
const summaryPending = new Map<string, Promise<ProductReviewSummary | null>>()

/**
 * Session-cached `review-summary` lookup: exactly one request per product id,
 * deduplicated across concurrent callers (a list of cards triggers one fetch
 * per product, never one per card). A failed lookup is remembered as `null`
 * for the session so a grid cannot turn an outage into a request storm; the
 * UI simply keeps showing nothing for that product.
 */
export function getSummaryCached(productId: number | string): Promise<ProductReviewSummary | null> {
  const key = String(productId)
  if (summaryCache.has(key)) return Promise.resolve(summaryCache.get(key) ?? null)

  const pending = summaryPending.get(key)
  if (pending) return pending

  const request = reviewsApi
    .summary(productId)
    .then((summary) => {
      summaryCache.set(key, summary)
      return summary
    })
    .catch(() => {
      summaryCache.set(key, null)
      return null
    })
    .finally(() => {
      summaryPending.delete(key)
    })

  summaryPending.set(key, request)
  return request
}

/**
 * Seeds the cache from rating fields embedded in a product payload (when the
 * backend ships them), so no `review-summary` request is needed for the id.
 */
export function seedSummaryCache(productId: number | string, summary: ProductReviewSummary | null): void {
  summaryCache.set(String(productId), summary)
}

export default reviewsApi
