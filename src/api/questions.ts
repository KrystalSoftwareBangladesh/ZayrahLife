import http from './http'
import type {
  PaginatedResponse,
  ProductQuestion,
  ProductQuestionCreateRequest
} from './types'

function buildQuery(params: { page?: number; page_size?: number }): string {
  const query = new URLSearchParams()
  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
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
  }
}

export default questionsApi
