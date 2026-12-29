import http from './http'
import type {
  PaginatedResponse,
  PermissionEntry,
  RoleCreateUpdateRequest,
  RoleRecord
} from './types'

/** Optional filters of the roles/permissions lists. */
export interface RoleListParams {
  page?: number
  page_size?: number
  search?: string
}

function buildQueryString(params: RoleListParams): string {
  const query = new URLSearchParams()

  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)

  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/**
 * Roles are Django groups (`/api/v1/roles/`) with their permission set.
 * Create/update take `name` + `permission_ids` (write-only); the responses
 * render the resolved `permissions`.
 */
export const rolesApi = {
  async list(params: RoleListParams = {}): Promise<PaginatedResponse<RoleRecord>> {
    return http.get<PaginatedResponse<RoleRecord>>(`/api/v1/roles/${buildQueryString(params)}`)
  },

  async getById(id: number): Promise<RoleRecord> {
    return http.get<RoleRecord>(`/api/v1/roles/${id}/`)
  },

  async create(data: RoleCreateUpdateRequest): Promise<RoleRecord> {
    return http.post<RoleRecord>('/api/v1/roles/', data)
  },

  async update(id: number, data: RoleCreateUpdateRequest): Promise<RoleRecord> {
    return http.patch<RoleRecord>(`/api/v1/roles/${id}/`, data)
  },

  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/roles/${id}/`)
  }
}

/** Read-only reference list of every permission (`GET /api/v1/permissions/`). */
export const permissionsApi = {
  async list(params: RoleListParams = {}): Promise<PaginatedResponse<PermissionEntry>> {
    return http.get<PaginatedResponse<PermissionEntry>>(`/api/v1/permissions/${buildQueryString(params)}`)
  }
}

export default rolesApi
