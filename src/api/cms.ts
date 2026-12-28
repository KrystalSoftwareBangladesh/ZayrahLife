import http from './http'
import type {
  CmsPageListParams,
  CmsPageListRow,
  CmsPageSummary,
  PaginatedResponse
} from './types'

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

/** Unauthenticated, unpermitted or missing staff route — all readable by the public list instead. */
function isUnreadable(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status
  return status === 401 || status === 403 || status === 404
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
