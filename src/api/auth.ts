import http from './http'
import type {
  LoginRequest,
  PasswordResetConfirmPayload,
  PasswordResetRequestPayload,
  PasswordResetResponse,
  RegisterRequest,
  RegisterResponse,
  TokenPair,
  UpdateSelfProfileRequest,
  UserProfile
} from './types'

interface LoginResponse {
  access: string
  refresh: string
}

export const authApi = {
  async login(credentials: LoginRequest): Promise<TokenPair> {
    const response = await http.post<LoginResponse>(
      '/api/v1/auth/login/',
      credentials,
      { skipAuth: true }
    )

    localStorage.setItem('accessToken', response.access)
    localStorage.setItem('refreshToken', response.refresh)

    return response
  },

  async register(data: RegisterRequest): Promise<RegisterResponse> {
    const response = await http.post<RegisterResponse>(
      '/api/v1/auth/register/',
      data,
      { skipAuth: true }
    )

    // The register response starts the same session a login would.
    localStorage.setItem('accessToken', response.data.access)
    localStorage.setItem('refreshToken', response.data.refresh)

    return response
  },

  /** Kicks off the forgot-password flow: sends the reset mail. Anonymous. */
  async requestPasswordReset(data: PasswordResetRequestPayload): Promise<PasswordResetResponse> {
    return http.post<PasswordResetResponse>(
      '/api/v1/auth/password-reset/request/',
      data,
      { skipAuth: true }
    )
  },

  /** Completes the forgot-password flow with the uid/token from the reset link. Anonymous. */
  async confirmPasswordReset(data: PasswordResetConfirmPayload): Promise<PasswordResetResponse> {
    return http.post<PasswordResetResponse>(
      '/api/v1/auth/password-reset/confirm/',
      data,
      { skipAuth: true }
    )
  },

  async logout(): Promise<void> {
    try {
      const refreshToken = localStorage.getItem('refreshToken')
      await http.post('/api/v1/auth/logout/', { refresh: refreshToken })
    } finally {
      localStorage.removeItem('accessToken')
      localStorage.removeItem('refreshToken')
      localStorage.removeItem('adminUser')
    }
  },

  async getProfile(): Promise<UserProfile> {
    return http.get<UserProfile>('/api/v1/users/me/')
  },

  async updateProfile(data: UpdateSelfProfileRequest): Promise<UserProfile> {
    return http.patch<UserProfile>('/api/v1/users/me/', data)
  }
}

export default authApi
