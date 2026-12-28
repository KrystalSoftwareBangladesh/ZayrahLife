import http from './http'
import type { ChangePasswordRequest, ChangePasswordResponse } from './types'

export const usersApi = {
  /** Self-service password change for the signed-in customer. */
  async changePassword(data: ChangePasswordRequest): Promise<ChangePasswordResponse> {
    return http.post<ChangePasswordResponse>('/api/v1/users/me/change-password/', data)
  }
}

export default usersApi
