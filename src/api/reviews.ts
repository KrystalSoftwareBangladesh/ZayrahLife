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

export default reviewsApi
