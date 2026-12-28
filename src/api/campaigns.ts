import http from './http'
import type {
  CampaignCreateRequest,
  CampaignDetail,
  CampaignList,
  CampaignListParams,
  CampaignPreviewResult,
  CampaignPublicDetail,
  CampaignPublicSummary,
  CampaignPublishResult,
  CampaignUpdateRequest,
  CampaignUpdateResult,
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

export const campaignsApi = {
  // ── Public (storefront) ────────────────────────────────────────

  /** Live campaigns, for the home strip and footer links. */
  async listLive(): Promise<CampaignPublicSummary[]> {
    return http.get<CampaignPublicSummary[]>('/api/v1/campaigns/public/live/')
  },

  /** Landing data for one live campaign; 404 before the start and after the end/cancel. */
  async getPublic(slug: string): Promise<CampaignPublicDetail> {
    return http.get<CampaignPublicDetail>(`/api/v1/campaigns/public/${encodeURIComponent(slug)}/`)
  },

  // ── Staff ──────────────────────────────────────────────────────

  /** Staff list with `phase`/`state`/`search`; the phase comes from the backend clock. */
  async list(params: CampaignListParams = {}): Promise<PaginatedResponse<CampaignList>> {
    return http.get<PaginatedResponse<CampaignList>>(`/api/v1/campaigns/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<CampaignDetail> {
    return http.get<CampaignDetail>(`/api/v1/campaigns/${id}/`)
  },

  /** Always creates a draft; publishing is its own action. */
  async create(data: CampaignCreateRequest): Promise<CampaignDetail> {
    return http.post<CampaignDetail>('/api/v1/campaigns/', data)
  },

  /**
   * Partial edit; a live campaign accepts only `name`, `description`, `note`,
   * `banners`, `cms_page` and `end_at`. Answers with the detail plus `left_out`
   * (products kept out by another campaign); a refused date change is a 400
   * whose `errors.conflicts` lists the clashing products.
   */
  async update(id: number, data: CampaignUpdateRequest): Promise<CampaignUpdateResult> {
    return http.patch<CampaignUpdateResult>(`/api/v1/campaigns/${id}/`, data)
  },

  /** Deletes a draft only; a published campaign is cancelled instead. */
  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/campaigns/${id}/`)
  },

  /** What the campaign would cover: matched/discounted counts and the skipped products. */
  async preview(id: number): Promise<CampaignPreviewResult> {
    return http.post<CampaignPreviewResult>(`/api/v1/campaigns/${id}/preview/`)
  },

  /** Publishes a draft; `start_now` starts it at the moment of publishing. */
  async publish(id: number, options: { start_now?: boolean } = {}): Promise<CampaignPublishResult> {
    return http.post<CampaignPublishResult>(`/api/v1/campaigns/${id}/publish/`, options)
  },

  /** Re-resolves the stored product list; scheduled or live campaigns only. */
  async refreshProducts(id: number): Promise<CampaignPublishResult> {
    return http.post<CampaignPublishResult>(`/api/v1/campaigns/${id}/refresh-products/`)
  },

  /** Ends a scheduled or live campaign now; nothing is deleted. */
  async cancel(id: number): Promise<CampaignDetail> {
    return http.post<CampaignDetail>(`/api/v1/campaigns/${id}/cancel/`)
  },

  /** A new draft with the same rule, selection and links, no dates. */
  async clone(id: number): Promise<CampaignDetail> {
    return http.post<CampaignDetail>(`/api/v1/campaigns/${id}/clone/`)
  }
}

export default campaignsApi
