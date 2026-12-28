import http from './http'
import type {
  PaginatedResponse,
  ProductReview,
  ProductReviewSummary,
  ReviewCreateRequest,
  ReviewEligibility
} from './types'

function buildQuery(params: { page?: number; page_size?: number }): string {
  const query = new URLSearchParams()
  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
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
  }
}

export default reviewsApi
