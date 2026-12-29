import http from './http'
import type {
  AdminChangeUserEmailRequest,
  AdminChangeUserPasswordRequest,
  AdminChangeUserUsernameRequest,
  AdminUserCreateRequest,
  AdminUserDetail,
  AdminUserListParams,
  AdminUserListRow,
  AdminUserUpdateRequest,
  AdminUserWriteResponse,
  AssignRoleRequest,
  ChangePasswordRequest,
  ChangePasswordResponse,
  PaginatedResponse,
  RemoveRoleRequest
} from './types'

function buildQueryString(params: AdminUserListParams): string {
  const query = new URLSearchParams()

  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)
  if (params.role !== undefined) query.set('role', String(params.role))
  if (params.duplicate_email !== undefined) query.set('duplicate_email', String(params.duplicate_email))
  if (params.duplicate_phone !== undefined) query.set('duplicate_phone', String(params.duplicate_phone))

  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

export const usersApi = {
  /** Self-service password change for the signed-in customer. */
  async changePassword(data: ChangePasswordRequest): Promise<ChangePasswordResponse> {
    return http.post<ChangePasswordResponse>('/api/v1/users/me/change-password/', data)
  },

  // ── Users & roles admin (issue #150) ─────────────────────────

  /** User rows; supports `search`, `role` and the duplicate filters. */
  async list(params: AdminUserListParams = {}): Promise<PaginatedResponse<AdminUserListRow>> {
    return http.get<PaginatedResponse<AdminUserListRow>>(`/api/v1/users/${buildQueryString(params)}`)
  },

  async getById(id: number): Promise<AdminUserDetail> {
    return http.get<AdminUserDetail>(`/api/v1/users/${id}/`)
  },

  async create(data: AdminUserCreateRequest): Promise<AdminUserWriteResponse> {
    return http.post<AdminUserWriteResponse>('/api/v1/users/', data)
  },

  /** `username` is part of the payload even for a PATCH (backend requirement). */
  async update(id: number, data: AdminUserUpdateRequest): Promise<AdminUserWriteResponse> {
    return http.patch<AdminUserWriteResponse>(`/api/v1/users/${id}/`, data)
  },

  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/users/${id}/`)
  },

  /** Adds a role (group) to the user. */
  async assignRole(id: number, data: AssignRoleRequest): Promise<void> {
    await http.post(`/api/v1/users/${id}/assign-role/`, data)
  },

  /** Removes a role (group) from the user. */
  async removeRole(id: number, data: RemoveRoleRequest): Promise<void> {
    await http.post(`/api/v1/users/${id}/remove-role/`, data)
  },

  /** Staff password reset for another user; both fields must match. */
  async changeUserPassword(id: number, data: AdminChangeUserPasswordRequest): Promise<void> {
    await http.post(`/api/v1/users/${id}/change-password/`, data)
  },

  /** Staff username change for another user. */
  async changeUsername(id: number, data: AdminChangeUserUsernameRequest): Promise<void> {
    await http.post(`/api/v1/users/${id}/change-username/`, data)
  },

  /** Staff e-mail change (or clear) for another user. */
  async changeEmail(id: number, data: AdminChangeUserEmailRequest): Promise<void> {
    await http.post(`/api/v1/users/${id}/change-email/`, data)
  }
}

export default usersApi
