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

// ── Sales-by-campaign reporting probe (issue #188) ───────────────
// BEGIN issue#188 probe block
//
// PARKED with evidence (probe 2026-12-29, read-only, against the shared
// backend `/schema/`): there is NO sales-by-campaign reporting surface,
// so no campaign performance panel is built.
//
// The complete reporting inventory is:
//   `/api/v1/sales/reports/performance/` (filters: `days`, `channel`,
//   `customer`, `status`), `/api/v1/sales/reports/by-category/`,
//   `/api/v1/sales/reports/by-brand/`, `/api/v1/sales/summary/`,
//   `/api/v1/sales/pending-count/`, `/api/v1/sales/amount-summary/`,
//   `/api/v1/sales/recent/`, `/api/v1/products/top-selling/`,
//   `/api/v1/products/reports/overview/`,
//   `/api/v1/products/reports/restock-insight/`,
//   `/api/v1/customers/reports/overview/`,
//   `/api/v1/customers/reports/new-customers/`.
// None takes or returns a campaign dimension. `campaign_name` exists only
// as a read-only per-line field of sale items ("Name of the sales campaign
// whose price this line was sold at, copied when the order was placed") and
// on campaign preview skip rows, and the sales list filters
// (`channel`, `customer`, `start_date`, `end_date`, `ordering`, `search`)
// carry no campaign filter — a by-campaign aggregate cannot be derived
// from one request either.
//
// Revisit when a by-campaign aggregate or a campaign filter on the sales
// reports exists; the panel then goes on the campaign admin/landing.
export const CAMPAIGN_SALES_REPORTING = {
  checkedOn: '2026-12-29',
  probe: '/schema/',
  aggregateExists: false
} as const
// END issue#188 probe block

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
