import http from './http'
import type {
  ApiError,
  Banner,
  BannerCreateRequest,
  BannerDisplay,
  BannerListParams,
  BannerPlacement,
  BannerPlacementRequest,
  BannerReorderRequest,
  BannerReorderResponse,
  BannerStorefront,
  BannerUpdateRequest,
  PaginatedResponse,
  PlacementListParams,
  TokenRefreshResponse
} from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://apizayrahlife.rkshaon.info'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/** `/available/` answers with a bare array; the schema also allows a paginated envelope. */
function rowsOf<T>(payload: T[] | PaginatedResponse<T>): T[] {
  return Array.isArray(payload) ? payload : payload.results ?? []
}

function toFormData(data: BannerCreateRequest | BannerUpdateRequest): FormData {
  const form = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (value instanceof File) form.append(key, value)
    else form.append(key, String(value))
  })
  return form
}

/**
 * A banner write needs `multipart/form-data` (the image fields are files),
 * which the shared JSON-only client cannot send and which is owned outside
 * this feature. This mirrors its bearer-token and refresh handling for the
 * upload calls only; the JSON calls go through `http` as everywhere else.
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

export const bannersApi = {
  /** Staff banner rows (`GET /api/v1/banners/`, filters: `search`, `is_active`, `placement`, `placement_code`). */
  async list(params: BannerListParams = {}): Promise<PaginatedResponse<Banner>> {
    return http.get<PaginatedResponse<Banner>>(`/api/v1/banners/${buildQuery(params)}`)
  },

  /** Banners not yet used by a campaign — the list the campaign picker offers. */
  async available(params: BannerListParams = {}): Promise<BannerStorefront[]> {
    const payload = await http.get<BannerStorefront[] | PaginatedResponse<BannerStorefront>>(
      `/api/v1/banners/available/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  /**
   * Storefront rows of `GET /api/v1/banners/` (publicly readable) for one
   * placement, e.g. `placement_code` + `is_active`. The envelope varies
   * (paginated or bare array), so the rows come back unwrapped; ordering and
   * the `start_at`/`end_at` window are applied by the caller.
   */
  async listPublic(params: BannerListParams = {}): Promise<BannerDisplay[]> {
    const payload = await http.get<BannerDisplay[] | PaginatedResponse<BannerDisplay>>(
      `/api/v1/banners/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  async getById(id: number): Promise<Banner> {
    return http.get<Banner>(`/api/v1/banners/${id}/`)
  },

  /**
   * Storefront display rows for explicit banner ids (a campaign landing's
   * `banner_ids`), keeping the id order. An id without a row — deleted since
   * it was linked — is dropped instead of failing the page.
   */
  async listDisplayByIds(ids: number[]): Promise<BannerDisplay[]> {
    const rows = await Promise.all(
      ids.map(id => http.get<BannerDisplay>(`/api/v1/banners/${id}/`).catch(() => null))
    )
    return rows.filter((row): row is BannerDisplay => row !== null)
  },

  /** `multipart/form-data`; `placement` and `image` are required. */
  async create(data: BannerCreateRequest): Promise<Banner> {
    return sendForm<Banner>('POST', '/api/v1/banners/', toFormData(data))
  },

  /** Also multipart so an image can be swapped together with the rest. */
  async update(id: number, data: BannerUpdateRequest): Promise<Banner> {
    return sendForm<Banner>('PATCH', `/api/v1/banners/${id}/`, toFormData(data))
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/banners/${id}/`)
  },

  /** New `display_order` values for the banners of one placement. */
  async reorder(data: BannerReorderRequest): Promise<BannerReorderResponse> {
    return http.post<BannerReorderResponse>('/api/v1/banners/reorder/', data)
  }
}

export const placementsApi = {
  /** Placement rows (`GET /api/v1/placements/`, filters: `search`, `is_active`). */
  async list(params: PlacementListParams = {}): Promise<PaginatedResponse<BannerPlacement>> {
    return http.get<PaginatedResponse<BannerPlacement>>(`/api/v1/placements/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<BannerPlacement> {
    return http.get<BannerPlacement>(`/api/v1/placements/${id}/`)
  },

  async create(data: BannerPlacementRequest): Promise<BannerPlacement> {
    return http.post<BannerPlacement>('/api/v1/placements/', data)
  },

  async update(id: number, data: Partial<BannerPlacementRequest>): Promise<BannerPlacement> {
    return http.patch<BannerPlacement>(`/api/v1/placements/${id}/`, data)
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/placements/${id}/`)
  }
}

export default bannersApi
