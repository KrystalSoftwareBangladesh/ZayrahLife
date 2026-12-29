import type { TokenRefreshResponse } from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://apizayrahlife.rkshaon.info'

interface RequestConfig extends Omit<globalThis.RequestInit, 'headers'> {
  skipAuth?: boolean
  headers?: Record<string, string>
}

interface QueuedRequest {
  resolve: (_value: string) => void
  reject: (_reason: unknown) => void
}

class HttpClient {
  private baseUrl: string
  private isRefreshing = false
  private refreshQueue: QueuedRequest[] = []

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getAccessToken(): string | null {
    return localStorage.getItem('accessToken')
  }

  private getRefreshToken(): string | null {
    return localStorage.getItem('refreshToken')
  }

  private setAccessToken(token: string): void {
    localStorage.setItem('accessToken', token)
  }

  clearTokens(): void {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('adminUser')
  }

  private processQueue(token: string | null, error: unknown = null): void {
    this.refreshQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error)
      } else if (token) {
        resolve(token)
      } else {
        reject(new Error('Token refresh failed'))
      }
    })
    this.refreshQueue = []
  }

  private async refreshAccessToken(): Promise<string | null> {
    const refreshToken = this.getRefreshToken()
    if (!refreshToken) {
      this.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      return null
    }

    if (this.isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        this.refreshQueue.push({ resolve, reject })
      })
    }

    this.isRefreshing = true

    try {
      const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: refreshToken })
      })

      if (!response.ok) {
        this.clearTokens()
        window.dispatchEvent(new CustomEvent('auth:logout'))
        this.processQueue(null, new Error('Refresh failed'))
        return null
      }

      const data: TokenRefreshResponse = await response.json()
      this.setAccessToken(data.access)
      this.processQueue(data.access)
      return data.access
    } catch (err) {
      this.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      this.processQueue(null, err)
      return null
    } finally {
      this.isRefreshing = false
    }
  }

  private async requestRaw(endpoint: string, config: RequestConfig = {}): Promise<globalThis.Response> {
    const { skipAuth = false, headers: customHeaders = {}, ...restConfig } = config

    // A `FormData` body sets its own `Content-Type` (with the multipart
    // boundary); JSON calls keep the default header.
    const headers: Record<string, string> = {
      ...(restConfig.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...customHeaders
    }

    if (!skipAuth) {
      const token = this.getAccessToken()
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
    }

    const url = `${this.baseUrl}${endpoint}`
    let response = await fetch(url, { ...restConfig, headers })

    if (response.status === 401 && !skipAuth) {
      const newToken = await this.refreshAccessToken()
      if (newToken) {
        headers['Authorization'] = `Bearer ${newToken}`
        response = await fetch(url, { ...restConfig, headers })
      } else {
        throw { message: 'Session expired', status: 401 }
      }
    }

    return response
  }

  private async request<T>(endpoint: string, config: RequestConfig = {}): Promise<T> {
    const response = await this.requestRaw(endpoint, config)

    if (!response.ok) {
      let errorData
      try {
        errorData = await response.json()
      } catch {
        errorData = null
      }
      throw {
        message: errorData?.detail || errorData?.message || 'Request failed',
        status: response.status,
        data: errorData
      }
    }

    if (response.status === 204) {
      // Documented contract (docs/api/endpoints.md): "a 204 No Content
      // resolves to {}". The empty object stands in for the absent body —
      // the one deliberate assertion in the client, kept in one place.
      return {} as T
    }

    return response.json()
  }

  /** Downloads a binary response (e.g. a PDF invoice) with its filename if provided. */
  async getBlob(endpoint: string, config: RequestConfig = {}): Promise<{ blob: Blob; filename: string | null }> {
    const response = await this.requestRaw(endpoint, config)

    if (!response.ok) {
      let errorData
      try {
        errorData = await response.json()
      } catch {
        errorData = null
      }
      throw {
        message: errorData?.detail || errorData?.message || 'Request failed',
        status: response.status,
        data: errorData
      }
    }

    const disposition = response.headers.get('Content-Disposition') || ''
    const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)

    return {
      blob: await response.blob(),
      filename: match?.[1] ?? null
    }
  }

  async get<T>(endpoint: string, config?: RequestConfig): Promise<T> {
    return this.request<T>(endpoint, { ...config, method: 'GET' })
  }

  async post<T>(endpoint: string, data?: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>(endpoint, {
      ...config,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined
    })
  }

  /**
   * `multipart/form-data` upload (the banner and product-image writes). The
   * browser sets the content type with its boundary; the bearer token, the
   * 401 refresh-and-replay flow and the `{ message, status, data }` error
   * shape are exactly the same as every JSON call, so `formatApiError` and
   * the auth handling apply unchanged.
   */
  async postForm<T>(
    endpoint: string,
    form: FormData,
    method: 'POST' | 'PATCH' | 'PUT' = 'POST',
    config: RequestConfig = {}
  ): Promise<T> {
    return this.request<T>(endpoint, { ...config, method, body: form })
  }

  async put<T>(endpoint: string, data?: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>(endpoint, {
      ...config,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined
    })
  }

  async patch<T>(endpoint: string, data?: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>(endpoint, {
      ...config,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined
    })
  }

  async delete<T>(endpoint: string, config?: RequestConfig): Promise<T> {
    return this.request<T>(endpoint, { ...config, method: 'DELETE' })
  }
}

export const http = new HttpClient(API_BASE_URL)
export default http
