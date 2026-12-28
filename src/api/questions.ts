import http from './http'
import type {
  AdminProductQuestion,
  AdminProductQuestionCreateRequest,
  AdminProductQuestionListParams,
  AdminProductQuestionUpdateRequest,
  PaginatedResponse,
  ProductQuestion,
  ProductQuestionCreateRequest
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

export const questionsApi = {
  /** Published questions plus the asker's own pending ones. */
  async list(productId: number | string, params: { page?: number; page_size?: number } = {}): Promise<PaginatedResponse<ProductQuestion>> {
    return http.get<PaginatedResponse<ProductQuestion>>(`/api/v1/products/${productId}/questions/${buildQuery(params)}`)
  },

  /** Creates a Pending question; guests must leave a contact (rate limited). */
  async ask(productId: number | string, data: ProductQuestionCreateRequest): Promise<ProductQuestion> {
    return http.post<ProductQuestion>(`/api/v1/products/${productId}/questions/`, data)
  },

  // ── Admin moderation ──────────────────────────────────────────

  /** Admin question list with status/source/product filters. */
  async listAll(params: AdminProductQuestionListParams = {}): Promise<PaginatedResponse<AdminProductQuestion>> {
    return http.get<PaginatedResponse<AdminProductQuestion>>(`/api/v1/product-questions/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<AdminProductQuestion> {
    return http.get<AdminProductQuestion>(`/api/v1/product-questions/${id}/`)
  },

  /** Creates a staff FAQ; it is published at once. */
  async createFaq(data: AdminProductQuestionCreateRequest): Promise<AdminProductQuestion> {
    return http.post<AdminProductQuestion>('/api/v1/product-questions/', data)
  },

  /** Cannot clear the answer of a published question. */
  async update(id: number, data: AdminProductQuestionUpdateRequest): Promise<AdminProductQuestion> {
    return http.patch<AdminProductQuestion>(`/api/v1/product-questions/${id}/`, data)
  },

  /** Soft delete (204). */
  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/product-questions/${id}/`)
  },

  /** Saves the answer and publishes the question. */
  async answer(id: number, answer: string): Promise<AdminProductQuestion> {
    return http.post<AdminProductQuestion>(`/api/v1/product-questions/${id}/answer/`, { answer })
  },

  /** Publishes a question; it needs an answer first (400 otherwise). */
  async publish(id: number): Promise<AdminProductQuestion> {
    return http.post<AdminProductQuestion>(`/api/v1/product-questions/${id}/publish/`)
  },

  /** Removes the question from the storefront. */
  async hide(id: number): Promise<AdminProductQuestion> {
    return http.post<AdminProductQuestion>(`/api/v1/product-questions/${id}/hide/`)
  }
}

export default questionsApi
