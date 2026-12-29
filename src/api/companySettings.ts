import http from './http'
import type {
  ApiError,
  CompanySettings,
  CompanySettingsRequest,
  TokenRefreshResponse
} from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://apizayrahlife.rkshaon.info'

function toFormData(data: object): FormData {
  const form = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (value instanceof File) form.append(key, value)
    else form.append(key, String(value))
  })
  return form
}

/**
 * The logo upload is `multipart/form-data` (the logo is a file), which the
 * shared JSON-only client cannot send and which is owned outside this
 * feature. This mirrors its bearer-token and refresh handling for the upload
 * call only; the JSON calls go through `http` as everywhere else. (Same
 * documented pattern as `src/api/banners.ts`, to be consolidated into a
 * shared `postForm` later.)
 */
async function sendForm<T>(method: 'POST' | 'PATCH' | 'PUT', endpoint: string, form: FormData): Promise<T> {
  const send = (token: string | null): Promise<globalThis.Response> =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form
    })

  const expired: ApiError = { message: 'Session expired', status: 401 }
  let response = await send(localStorage.getItem('accessToken'))

  if (response.status === 401) {
    const refreshToken = localStorage.getItem('refreshToken')
    if (!refreshToken) {
      http.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      throw expired
    }
    let tokens: TokenRefreshResponse
    try {
      tokens = await http.post<TokenRefreshResponse>('/api/v1/auth/refresh/', { refresh: refreshToken })
    } catch (err) {
      http.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      throw err
    }
    localStorage.setItem('accessToken', tokens.access)
    response = await send(tokens.access)
    if (response.status === 401) {
      http.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      throw expired
    }
  }

  if (!response.ok) {
    let errorData: { detail?: string; message?: string } | null = null
    try {
      errorData = await response.json()
    } catch {
      errorData = null
    }
    const error: ApiError = {
      message: errorData?.detail || errorData?.message || 'Request failed',
      status: response.status,
      data: errorData
    }
    throw error
  }

  if (response.status === 204) return {} as T
  return response.json()
}

/**
 * The seller's own details (name, contact, tax id, logo) that documents and
 * emails print. Exactly one row exists; it is created empty on first access.
 */
export const companySettingsApi = {
  async get(): Promise<CompanySettings> {
    return http.get<CompanySettings>('/api/v1/company-settings/')
  },

  /** Partial update of the stored values. */
  async update(data: CompanySettingsRequest): Promise<CompanySettings> {
    return http.patch<CompanySettings>('/api/v1/company-settings/', data)
  },

  /** `multipart/form-data` with a single `logo` file; format/size refusals come back as field errors. */
  async uploadLogo(logo: File): Promise<CompanySettings> {
    return sendForm<CompanySettings>('POST', '/api/v1/company-settings/logo/', toFormData({ logo }))
  },

  /** Removes the stored logo (204). */
  async removeLogo(): Promise<void> {
    await http.delete<void>('/api/v1/company-settings/logo/')
  }
}

export default companySettingsApi
