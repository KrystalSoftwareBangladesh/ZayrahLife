import http from './http'
import type {
  PaginatedResponse,
  SmsCampaign,
  SmsCampaignListParams,
  SmsCampaignPreview,
  SmsCampaignRequest,
  SmsCampaignSendRequest,
  SmsCampaignSendResult,
  SmsCampaignSummary,
  SmsCampaignTestSendRequest,
  SmsCampaignUpdateRequest,
  SmsTemplate,
  SmsTemplateListParams,
  SmsTemplatePreview,
  SmsTemplatePreviewRequest,
  SmsTemplateRequest,
  SmsTemplateUpdateRequest,
  MessageSummaryPeriod
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

// ── SMS templates & campaigns (issue#111) ───────────────────────

export const smsTemplatesApi = {
  /** SMS templates for campaigns; `search` covers name and body. */
  async list(params: SmsTemplateListParams = {}): Promise<PaginatedResponse<SmsTemplate>> {
    return http.get<PaginatedResponse<SmsTemplate>>(`/api/v1/sms-templates/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<SmsTemplate> {
    return http.get<SmsTemplate>(`/api/v1/sms-templates/${id}/`)
  },

  async create(data: SmsTemplateRequest): Promise<SmsTemplate> {
    return http.post<SmsTemplate>('/api/v1/sms-templates/', data)
  },

  /** Partial edit; delete is a soft delete on the backend. */
  async update(id: number, data: SmsTemplateUpdateRequest): Promise<SmsTemplate> {
    return http.patch<SmsTemplate>(`/api/v1/sms-templates/${id}/`, data)
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/sms-templates/${id}/`)
  },

  /** Renders any body for a sample customer and reports its size; sends nothing. */
  async preview(data: SmsTemplatePreviewRequest): Promise<SmsTemplatePreview> {
    return http.post<SmsTemplatePreview>('/api/v1/sms-templates/preview/', data)
  }
}

export const smsCampaignsApi = {
  /** Staff list with `status`/`audience_type`/`search` filters. */
  async list(params: SmsCampaignListParams = {}): Promise<PaginatedResponse<SmsCampaign>> {
    return http.get<PaginatedResponse<SmsCampaign>>(`/api/v1/sms-campaigns/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<SmsCampaign> {
    return http.get<SmsCampaign>(`/api/v1/sms-campaigns/${id}/`)
  },

  /** Always creates a draft; `send` is its own action. */
  async create(data: SmsCampaignRequest): Promise<SmsCampaign> {
    return http.post<SmsCampaign>('/api/v1/sms-campaigns/', data)
  },

  /** Partial edit; only a draft or scheduled campaign can be edited (400 otherwise). */
  async update(id: number, data: SmsCampaignUpdateRequest): Promise<SmsCampaign> {
    return http.patch<SmsCampaign>(`/api/v1/sms-campaigns/${id}/`, data)
  },

  /** Who would get it now: recipients, skipped-by-reason, total parts, samples and warnings. */
  async preview(id: number): Promise<SmsCampaignPreview> {
    return http.get<SmsCampaignPreview>(`/api/v1/sms-campaigns/${id}/preview/`)
  },

  /** Sends a draft now, or schedules it with `scheduled_at`; the response adds `warnings`. */
  async send(id: number, data: SmsCampaignSendRequest = {}): Promise<SmsCampaignSendResult> {
    return http.post<SmsCampaignSendResult>(`/api/v1/sms-campaigns/${id}/send/`, data)
  },

  /** Stops a draft, scheduled or sending campaign; the campaign stays as a record. */
  async cancel(id: number): Promise<SmsCampaign> {
    return http.post<SmsCampaign>(`/api/v1/sms-campaigns/${id}/cancel/`)
  },

  /** Sends the campaign text to one number, filled in with your own name. */
  async testSend(id: number, data: SmsCampaignTestSendRequest): Promise<void> {
    await http.post<void>(`/api/v1/sms-campaigns/${id}/test-send/`, data)
  },

  /** Campaigns by status, next scheduled send and message counts for the summary cards. */
  async summary(period: MessageSummaryPeriod = '7d'): Promise<SmsCampaignSummary> {
    return http.get<SmsCampaignSummary>(`/api/v1/sms-campaigns/summary/${buildQuery({ period })}`)
  }
}

// ── Contact-list picker support (issue#111) ─────────────────────
// The campaign form picks imported contact lists; the full marketing-data
// surface for these lists (import, contacts, summaries) lands with issue#113.

export const smsContactListsApi = {
  /** Imported contact lists; `search` covers name and source. */
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<SmsContactListSummaryRow>> {
    return http.get<PaginatedResponse<SmsContactListSummaryRow>>(`/api/v1/sms-contact-lists/${buildQuery(params)}`)
  }
}

/** The list row as the picker needs it (full row type arrives with issue#113). */
export interface SmsContactListSummaryRow {
  id: number
  name: string
  source: string
  consent_confirmed: boolean
  contact_count: number
  created_by: number | null
  created_at: string
  updated_at: string
}

export default smsCampaignsApi
