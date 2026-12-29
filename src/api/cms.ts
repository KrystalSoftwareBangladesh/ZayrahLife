import http from './http'
import type {
  ApiError,
  CmsAuditLogEntry,
  CmsDocument,
  CmsDocumentCreateRequest,
  CmsDocumentListRow,
  CmsDocumentUpdateRequest,
  CmsGlobalSection,
  CmsGlobalSectionCreateRequest,
  CmsGlobalSectionListRow,
  CmsGlobalSectionUpdateRequest,
  CmsImage,
  CmsImageCreateRequest,
  CmsImageListRow,
  CmsImageUpdateRequest,
  CmsMediaConfig,
  CmsNavigationMenuItem,
  CmsNavigationItemReorderRequest,
  CmsNavigationItemRequest,
  CmsNavigationItemUpdateRequest,
  CmsNavigationMenu,
  CmsNavigationMenuDetail,
  CmsNavigationMenuRequest,
  CmsPageCreateRequest,
  CmsPageDetail,
  CmsPageListRow,
  CmsPageListParams,
  CmsPagePreviewToken,
  CmsPagePreviewTokenRequest,
  CmsPagePublishRequest,
  CmsPageRevision,
  CmsPageRollbackRequest,
  CmsPageSectionReorderRequest,
  CmsPageSectionRow,
  CmsPageSectionWriteRequest,
  CmsPageSummary,
  CmsPageUpdateRequest,
  CmsPagedListParams,
  CmsPreviewPage,
  CmsPublicNavNode,
  CmsPublicPage,
  CmsPublicPageParams,
  CmsRedirect,
  CmsRedirectResolve,
  CmsSectionBlock,
  CmsSectionPreviewToken,
  CmsSectionPreviewTokenRequest,
  CmsSectionPublishRequest,
  CmsSectionReference,
  CmsSectionRollbackRequest,
  CmsSectionTypeMeta,
  CmsSitemapEntry,
  CmsStaffPageListParams,
  PaginatedResponse,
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

/** The list endpoints answer with a bare array; the schema also allows a paginated envelope. */
function rowsOf<T>(payload: T[] | PaginatedResponse<T>): T[] {
  return Array.isArray(payload) ? payload : payload.results ?? []
}

/** Bare array or envelope, normalized for callers that page through rows. */
function envelopeOf<T>(payload: T[] | PaginatedResponse<T>): PaginatedResponse<T> {
  if (Array.isArray(payload)) return { count: payload.length, results: payload, next: null, previous: null }
  return payload
}

/** Unauthenticated, unpermitted or missing staff route — all readable by the public list instead. */
function isUnreadable(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status
  return status === 401 || status === 403 || status === 404
}

function isNotFound(err: unknown): boolean {
  return (err as { status?: number } | null)?.status === 404
}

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
 * A media write needs `multipart/form-data` (the file fields are binaries),
 * which the shared JSON-only client cannot send and which is owned outside
 * this feature. This mirrors its bearer-token and refresh handling for the
 * upload calls only; the JSON calls go through `http` as everywhere else.
 * (Copied from src/api/banners.ts — a later issue consolidates it into a
 * shared `postForm`.)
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

// ── Public (storefront) ──────────────────────────────────────────

export const cmsPublicApi = {
  /**
   * `GET /api/v1/cms/public/pages/` — the published list; with `path` or
   * `slug` the one page with its resolved composition (path wins when both
   * are given). Unknown/unpublished/archived paths answer 404, which is
   * mapped to `null` here; other failures still throw.
   */
  async getPage(params: CmsPublicPageParams): Promise<CmsPublicPage | null> {
    try {
      const payload = await http.get<CmsPublicPage | CmsPublicPage[] | PaginatedResponse<CmsPublicPage>>(
        `/api/v1/cms/public/pages/${buildQuery(params)}`
      )
      if (Array.isArray(payload)) return payload[0] ?? null
      if ('results' in payload) return payload.results[0] ?? null
      return payload
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  },

  /** Published pages (light rows carry the resolved composition too). */
  async listPages(params: CmsPagedListParams = {}): Promise<CmsPublicPage[]> {
    const payload = await http.get<CmsPublicPage[] | PaginatedResponse<CmsPublicPage>>(
      `/api/v1/cms/public/pages/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  /**
   * `GET /api/v1/cms/public/navigation/{key}/` — a nested tree per menu key.
   * The backend 404s when no menu owns the key; that (and any failure) means
   * "no CMS navigation", so the caller keeps its static links.
   */
  async getNavigation(key: string): Promise<CmsPublicNavNode[]> {
    try {
      const payload = await http.get<CmsPublicNavNode[]>(`/api/v1/cms/public/navigation/${encodeURIComponent(key)}/`)
      return Array.isArray(payload) ? payload : []
    } catch (err) {
      if (isNotFound(err)) return []
      throw err
    }
  },

  /** `GET /api/v1/cms/public/sitemap/` — published paths, e.g. for SEO tooling. */
  async getSitemap(params: CmsPagedListParams = {}): Promise<CmsSitemapEntry[]> {
    const payload = await http.get<CmsSitemapEntry[] | PaginatedResponse<CmsSitemapEntry>>(
      `/api/v1/cms/public/sitemap/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  /** `GET /api/v1/cms/public/preview/{token}/` — the revision a preview token was minted for. */
  async getPreview(token: string): Promise<CmsPreviewPage> {
    return http.get<CmsPreviewPage>(`/api/v1/cms/public/preview/${encodeURIComponent(token)}/`)
  }
}

// ── Staff pages ──────────────────────────────────────────────────

export const cmsPagesApi = {
  /** `GET /api/v1/cms/pages/` — drafts included; `search` is the only filter the API takes. */
  async list(params: CmsStaffPageListParams = {}): Promise<PaginatedResponse<CmsPageListRow>> {
    const payload = await http.get<CmsPageListRow[] | PaginatedResponse<CmsPageListRow>>(
      `/api/v1/cms/pages/${buildQuery(params)}`
    )
    return envelopeOf(payload)
  },

  /** The composition lives on the detail — `GET /pages/{id}/sections/` does not exist. */
  async getById(id: number | string): Promise<CmsPageDetail> {
    return http.get<CmsPageDetail>(`/api/v1/cms/pages/${id}/`)
  },

  async create(data: CmsPageCreateRequest): Promise<CmsPageDetail> {
    return http.post<CmsPageDetail>('/api/v1/cms/pages/', data)
  },

  /** Partial edit (`PATCH`; the route also accepts `PUT`). */
  async update(id: number | string, data: CmsPageUpdateRequest): Promise<CmsPageDetail> {
    return http.patch<CmsPageDetail>(`/api/v1/cms/pages/${id}/`, data)
  },

  async remove(id: number | string): Promise<void> {
    await http.delete<void>(`/api/v1/cms/pages/${id}/`)
  },

  /** Lifecycle — every action answers with the refreshed detail. */
  async publish(id: number | string, data: CmsPagePublishRequest = {}): Promise<CmsPageDetail> {
    return http.post<CmsPageDetail>(`/api/v1/cms/pages/${id}/publish/`, data)
  },

  async unpublish(id: number | string): Promise<CmsPageDetail> {
    return http.post<CmsPageDetail>(`/api/v1/cms/pages/${id}/unpublish/`)
  },

  async archive(id: number | string): Promise<CmsPageDetail> {
    return http.post<CmsPageDetail>(`/api/v1/cms/pages/${id}/archive/`)
  },

  async restore(id: number | string): Promise<CmsPageDetail> {
    return http.post<CmsPageDetail>(`/api/v1/cms/pages/${id}/restore/`)
  },

  async revisions(id: number | string, params: CmsStaffPageListParams = {}): Promise<CmsPageRevision[]> {
    const payload = await http.get<CmsPageRevision[] | PaginatedResponse<CmsPageRevision>>(
      `/api/v1/cms/pages/${id}/revisions/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  /** `POST .../rollback/` with `{ revision_id }` (there is no separate revert endpoint). */
  async rollback(id: number | string, data: CmsPageRollbackRequest): Promise<CmsPageDetail> {
    return http.post<CmsPageDetail>(`/api/v1/cms/pages/${id}/rollback/`, data)
  },

  /** `POST .../preview-token/` then `GET /api/v1/cms/public/preview/{token}/`. */
  async previewToken(id: number | string, data: CmsPagePreviewTokenRequest = {}): Promise<CmsPagePreviewToken> {
    return http.post<CmsPagePreviewToken>(`/api/v1/cms/pages/${id}/preview-token/`, data)
  },

  // ── Composition rows ─────────────────────────────────────────

  /** `POST /pages/{id}/sections/` — a row is global-section or inline, never both. */
  async addSection(pageId: number | string, data: CmsPageSectionWriteRequest): Promise<CmsPageSectionRow> {
    return http.post<CmsPageSectionRow>(`/api/v1/cms/pages/${pageId}/sections/`, data)
  },

  async getSection(pageId: number | string, sectionId: number): Promise<CmsPageSectionRow> {
    return http.get<CmsPageSectionRow>(`/api/v1/cms/pages/${pageId}/sections/${sectionId}/`)
  },

  async updateSection(
    pageId: number | string,
    sectionId: number,
    data: CmsPageSectionWriteRequest
  ): Promise<CmsPageSectionRow> {
    return http.patch<CmsPageSectionRow>(`/api/v1/cms/pages/${pageId}/sections/${sectionId}/`, data)
  },

  async removeSection(pageId: number | string, sectionId: number): Promise<void> {
    await http.delete<void>(`/api/v1/cms/pages/${pageId}/sections/${sectionId}/`)
  },

  async duplicateSection(pageId: number | string, sectionId: number): Promise<CmsPageSectionRow> {
    return http.post<CmsPageSectionRow>(`/api/v1/cms/pages/${pageId}/sections/${sectionId}/duplicate/`)
  },

  /** `PUT .../sections/reorder/` with the full ordered row-id list. */
  async reorderSections(pageId: number | string, data: CmsPageSectionReorderRequest): Promise<CmsPageSectionRow[]> {
    const payload = await http.put<CmsPageSectionRow[] | PaginatedResponse<CmsPageSectionRow>>(
      `/api/v1/cms/pages/${pageId}/sections/reorder/`,
      data
    )
    return rowsOf(payload)
  }
}

// ── Global sections ──────────────────────────────────────────────

export const cmsSectionsApi = {
  async list(params: CmsPagedListParams = {}): Promise<CmsGlobalSectionListRow[]> {
    const payload = await http.get<CmsGlobalSectionListRow[] | PaginatedResponse<CmsGlobalSectionListRow>>(
      `/api/v1/cms/sections/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  async getById(id: number): Promise<CmsGlobalSection> {
    return http.get<CmsGlobalSection>(`/api/v1/cms/sections/${id}/`)
  },

  async create(data: CmsGlobalSectionCreateRequest): Promise<CmsGlobalSection> {
    return http.post<CmsGlobalSection>('/api/v1/cms/sections/', data)
  },

  async update(id: number, data: CmsGlobalSectionUpdateRequest): Promise<CmsGlobalSection> {
    return http.patch<CmsGlobalSection>(`/api/v1/cms/sections/${id}/`, data)
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/cms/sections/${id}/`)
  },

  async publish(id: number, data: CmsSectionPublishRequest = {}): Promise<CmsGlobalSection> {
    return http.post<CmsGlobalSection>(`/api/v1/cms/sections/${id}/publish/`, data)
  },

  async unpublish(id: number): Promise<CmsGlobalSection> {
    return http.post<CmsGlobalSection>(`/api/v1/cms/sections/${id}/unpublish/`)
  },

  async archive(id: number): Promise<CmsGlobalSection> {
    return http.post<CmsGlobalSection>(`/api/v1/cms/sections/${id}/archive/`)
  },

  /** Note: unlike pages, global sections have no `restore/` route. */
  async rollback(id: number, data: CmsSectionRollbackRequest): Promise<CmsGlobalSection> {
    return http.post<CmsGlobalSection>(`/api/v1/cms/sections/${id}/rollback/`, data)
  },

  async revisions(id: number, params: CmsPagedListParams = {}): Promise<CmsPageRevision[]> {
    const payload = await http.get<CmsPageRevision[] | PaginatedResponse<CmsPageRevision>>(
      `/api/v1/cms/sections/${id}/revisions/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  /** Where the section is used, before a dependency-refusing delete. */
  async references(id: number, params: CmsPagedListParams = {}): Promise<CmsSectionReference[]> {
    const payload = await http.get<CmsSectionReference[] | PaginatedResponse<CmsSectionReference>>(
      `/api/v1/cms/sections/${id}/references/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  async previewToken(id: number, data: CmsSectionPreviewTokenRequest = {}): Promise<CmsSectionPreviewToken> {
    return http.post<CmsSectionPreviewToken>(`/api/v1/cms/sections/${id}/preview-token/`, data)
  }
}

export const cmsSectionTypesApi = {
  /** The block catalogue global sections are authored against. */
  async list(): Promise<CmsSectionTypeMeta[]> {
    const payload = await http.get<CmsSectionTypeMeta[] | PaginatedResponse<CmsSectionTypeMeta>>(
      '/api/v1/cms/section-types/'
    )
    return rowsOf(payload)
  }
}

// ── Navigation (staff) ───────────────────────────────────────────

export const cmsNavigationApi = {
  async listMenus(params: CmsPagedListParams = {}): Promise<PaginatedResponse<CmsNavigationMenu>> {
    const payload = await http.get<CmsNavigationMenu[] | PaginatedResponse<CmsNavigationMenu>>(
      `/api/v1/cms/navigation/${buildQuery(params)}`
    )
    return envelopeOf(payload)
  },

  /** Detail carries the full item tree rows (`items` is flat, parent-linked). */
  async getMenu(id: number): Promise<CmsNavigationMenuDetail> {
    return http.get<CmsNavigationMenuDetail>(`/api/v1/cms/navigation/${id}/`)
  },

  /** `is_active` is not writable — the menu detail decides visibility. */
  async createMenu(data: CmsNavigationMenuRequest): Promise<CmsNavigationMenu> {
    return http.post<CmsNavigationMenu>('/api/v1/cms/navigation/', data)
  },

  async updateMenu(id: number, data: CmsNavigationMenuRequest): Promise<CmsNavigationMenu> {
    return http.patch<CmsNavigationMenu>(`/api/v1/cms/navigation/${id}/`, data)
  },

  async removeMenu(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/cms/navigation/${id}/`)
  },

  async createItem(menuId: number, data: CmsNavigationItemRequest): Promise<CmsNavigationMenuItem> {
    return http.post<CmsNavigationMenuItem>(`/api/v1/cms/navigation/${menuId}/items/`, data)
  },

  async getItem(menuId: number, itemId: number): Promise<CmsNavigationMenuItem> {
    return http.get<CmsNavigationMenuItem>(`/api/v1/cms/navigation/${menuId}/items/${itemId}/`)
  },

  async updateItem(menuId: number, itemId: number, data: CmsNavigationItemUpdateRequest): Promise<CmsNavigationMenuItem> {
    return http.patch<CmsNavigationMenuItem>(`/api/v1/cms/navigation/${menuId}/items/${itemId}/`, data)
  },

  async removeItem(menuId: number, itemId: number): Promise<void> {
    await http.delete<void>(`/api/v1/cms/navigation/${menuId}/items/${itemId}/`)
  },

  /** `PUT .../items/reorder/` — new order of the children of `parent`. */
  async reorderItems(menuId: number, data: CmsNavigationItemReorderRequest): Promise<CmsNavigationMenuItem[]> {
    const payload = await http.put<CmsNavigationMenuItem[] | PaginatedResponse<CmsNavigationMenuItem>>(
      `/api/v1/cms/navigation/${menuId}/items/reorder/`,
      data
    )
    return rowsOf(payload)
  }
}

// ── Media ────────────────────────────────────────────────────────

export const cmsMediaApi = {
  async listImages(params: CmsPagedListParams = {}): Promise<PaginatedResponse<CmsImageListRow>> {
    const payload = await http.get<CmsImageListRow[] | PaginatedResponse<CmsImageListRow>>(
      `/api/v1/cms/media/images/${buildQuery(params)}`
    )
    return envelopeOf(payload)
  },

  async getImage(id: number): Promise<CmsImage> {
    return http.get<CmsImage>(`/api/v1/cms/media/images/${id}/`)
  },

  /** `multipart/form-data`; `image` is required, `title`/`alt_text` optional. */
  async createImage(data: CmsImageCreateRequest): Promise<CmsImage> {
    return sendForm<CmsImage>('POST', '/api/v1/cms/media/images/', toFormData(data))
  },

  async updateImage(id: number, data: CmsImageUpdateRequest): Promise<CmsImage> {
    return sendForm<CmsImage>('PATCH', `/api/v1/cms/media/images/${id}/`, toFormData(data))
  },

  /** A delete refused for dependencies answers 400 with the usage in `data`. */
  async removeImage(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/cms/media/images/${id}/`)
  },

  async listDocuments(params: CmsPagedListParams = {}): Promise<PaginatedResponse<CmsDocumentListRow>> {
    const payload = await http.get<CmsDocumentListRow[] | PaginatedResponse<CmsDocumentListRow>>(
      `/api/v1/cms/media/documents/${buildQuery(params)}`
    )
    return envelopeOf(payload)
  },

  async getDocument(id: number): Promise<CmsDocument> {
    return http.get<CmsDocument>(`/api/v1/cms/media/documents/${id}/`)
  },

  /** `multipart/form-data`; `file` is required. */
  async createDocument(data: CmsDocumentCreateRequest): Promise<CmsDocument> {
    return sendForm<CmsDocument>('POST', '/api/v1/cms/media/documents/', toFormData(data))
  },

  async updateDocument(id: number, data: CmsDocumentUpdateRequest): Promise<CmsDocument> {
    return sendForm<CmsDocument>('PATCH', `/api/v1/cms/media/documents/${id}/`, toFormData(data))
  },

  async removeDocument(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/cms/media/documents/${id}/`)
  },

  /** Upload limits and allowed extensions, for readable pre-flight validation. */
  async getMediaConfig(): Promise<CmsMediaConfig> {
    return http.get<CmsMediaConfig>('/api/v1/cms/media-config/')
  },

  async updateMediaConfig(data: Partial<CmsMediaConfig>): Promise<CmsMediaConfig> {
    return http.patch<CmsMediaConfig>('/api/v1/cms/media-config/', data)
  }
}

// ── Redirects (read-only) ────────────────────────────────────────

export const cmsRedirectsApi = {
  async list(params: CmsPagedListParams = {}): Promise<PaginatedResponse<CmsRedirect>> {
    const payload = await http.get<CmsRedirect[] | PaginatedResponse<CmsRedirect>>(
      `/api/v1/cms/redirects/${buildQuery(params)}`
    )
    return envelopeOf(payload)
  },

  async getById(id: number): Promise<CmsRedirect> {
    return http.get<CmsRedirect>(`/api/v1/cms/redirects/${id}/`)
  },

  /**
   * `GET /api/v1/cms/redirects/resolve/` (public) — the target for an old
   * path, `null` when nothing redirects it (the route 404s then). The query
   * parameter is undocumented in the schema; `path` is used.
   */
  async resolve(path: string): Promise<CmsRedirectResolve | null> {
    try {
      return await http.get<CmsRedirectResolve>(`/api/v1/cms/redirects/resolve/${buildQuery({ path })}`)
    } catch (err) {
      if (isNotFound(err)) return null
      throw err
    }
  }
}

// ── Audit log ────────────────────────────────────────────────────

export const cmsAuditApi = {
  async list(params: CmsPagedListParams = {}): Promise<CmsAuditLogEntry[]> {
    const payload = await http.get<CmsAuditLogEntry[] | PaginatedResponse<CmsAuditLogEntry>>(
      `/api/v1/cms/audit-logs/${buildQuery(params)}`
    )
    return rowsOf(payload)
  }
}

/** Convenience for block editors: exactly one `{ type, value }` block per row. */
export function singleBlock(type: string, value: unknown): CmsSectionBlock[] {
  return [{ type, value }]
}

export const cmsApi = {
  /** Staff rows (`GET /api/v1/cms/pages/`) — drafts included; needs `view_cmspage`. */
  async listStaff(params: CmsPageListParams = {}): Promise<CmsPageSummary[]> {
    const payload = await http.get<CmsPageListRow[] | PaginatedResponse<CmsPageListRow>>(
      `/api/v1/cms/pages/${buildQuery(params)}`
    )
    return rowsOf(payload).map(row => ({ id: row.id, title: row.title, slug: row.slug, path: row.url_path }))
  },

  /**
   * Published rows (`GET /api/v1/cms/public/pages/`), readable without auth;
   * `path`/`slug` look up one page with its composition.
   */
  async listPublic(params: { path?: string; slug?: string; page?: number; page_size?: number } = {}): Promise<CmsPageSummary[]> {
    const payload = await http.get<CmsPageSummary[] | PaginatedResponse<CmsPageSummary>>(
      `/api/v1/cms/public/pages/${buildQuery(params)}`
    )
    return rowsOf(payload)
  },

  /** Pages for the campaign `cms_page` picker: the staff list when the account can read it, the public one otherwise. */
  async listPages(): Promise<CmsPageSummary[]> {
    try {
      return await cmsApi.listStaff()
    } catch (err) {
      if (isUnreadable(err)) return cmsApi.listPublic()
      throw err
    }
  }
}

export default cmsApi
