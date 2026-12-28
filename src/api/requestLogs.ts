import http from './http'
import type { PaginatedResponse, RequestLog, RequestLogDetail, RequestLogListParams } from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/**
 * Read-only viewer over the API request log (`/api/v1/request-logs/`).
 * Records are written by the backend's middleware: create, update and
 * delete are not routed at all (405), so only list and retrieve exist
 * here. Detail payload fields are permission-gated server-side and
 * arrive *omitted* when the reader lacks their permission.
 */
export const requestLogsApi = {
  async list(params: RequestLogListParams = {}): Promise<PaginatedResponse<RequestLog>> {
    return http.get<PaginatedResponse<RequestLog>>(`/api/v1/request-logs/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<RequestLogDetail> {
    return http.get<RequestLogDetail>(`/api/v1/request-logs/${id}/`)
  }
}

export default requestLogsApi
