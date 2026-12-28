import http from './http'
import type {
  EmailCampaign,
  EmailCampaignListParams,
  EmailCampaignPreview,
  EmailCampaignRequest,
  EmailCampaignSendRequest,
  EmailCampaignUpdateRequest,
  EmailCampaignSendResult,
  EmailCampaignSummary,
  EmailCampaignTestSendRequest,
  EmailTemplate,
  EmailTemplateListParams,
  EmailTemplatePreview,
  EmailTemplatePreviewRequest,
  EmailTemplateRequest,
  EmailTemplateUpdateRequest,
  MessageSummaryPeriod,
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

// ── Email templates & campaigns (issue#109) ─────────────────────

export const emailTemplatesApi = {
  /** Email templates for campaigns; `search` covers name, subject and body. */
  async list(params: EmailTemplateListParams = {}): Promise<PaginatedResponse<EmailTemplate>> {
    return http.get<PaginatedResponse<EmailTemplate>>(`/api/v1/email-templates/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<EmailTemplate> {
    return http.get<EmailTemplate>(`/api/v1/email-templates/${id}/`)
  },

  async create(data: EmailTemplateRequest): Promise<EmailTemplate> {
    return http.post<EmailTemplate>('/api/v1/email-templates/', data)
  },

  /** Partial edit; delete is a soft delete on the backend. */
  async update(id: number, data: EmailTemplateUpdateRequest): Promise<EmailTemplate> {
    return http.patch<EmailTemplate>(`/api/v1/email-templates/${id}/`, data)
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/email-templates/${id}/`)
  },

  /** Renders a subject/body for a sample customer; sends and saves nothing. */
  async preview(data: EmailTemplatePreviewRequest): Promise<EmailTemplatePreview> {
    return http.post<EmailTemplatePreview>('/api/v1/email-templates/preview/', data)
  }
}

export const emailCampaignsApi = {
  /** Staff list with `status`/`audience_type`/`search` filters. */
  async list(params: EmailCampaignListParams = {}): Promise<PaginatedResponse<EmailCampaign>> {
    return http.get<PaginatedResponse<EmailCampaign>>(`/api/v1/email-campaigns/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<EmailCampaign> {
    return http.get<EmailCampaign>(`/api/v1/email-campaigns/${id}/`)
  },

  /** Always creates a draft; `send` is its own action. */
  async create(data: EmailCampaignRequest): Promise<EmailCampaign> {
    return http.post<EmailCampaign>('/api/v1/email-campaigns/', data)
  },

  /** Partial edit; only a draft or scheduled campaign can be edited (400 otherwise). */
  async update(id: number, data: EmailCampaignUpdateRequest): Promise<EmailCampaign> {
    return http.patch<EmailCampaign>(`/api/v1/email-campaigns/${id}/`, data)
  },

  /** Who would get the message right now: recipients, skipped-by-reason, samples and warnings. */
  async preview(id: number): Promise<EmailCampaignPreview> {
    return http.get<EmailCampaignPreview>(`/api/v1/email-campaigns/${id}/preview/`)
  },

  /** Sends a draft now, or schedules it with `scheduled_at`; the response adds `warnings`. */
  async send(id: number, data: EmailCampaignSendRequest = {}): Promise<EmailCampaignSendResult> {
    return http.post<EmailCampaignSendResult>(`/api/v1/email-campaigns/${id}/send/`, data)
  },

  /** Stops a draft, scheduled or sending campaign; the campaign stays as a record. */
  async cancel(id: number): Promise<EmailCampaign> {
    return http.post<EmailCampaign>(`/api/v1/email-campaigns/${id}/cancel/`)
  },

  /** Sends the campaign text to one address, filled in with your own name. */
  async testSend(id: number, data: EmailCampaignTestSendRequest): Promise<void> {
    await http.post<void>(`/api/v1/email-campaigns/${id}/test-send/`, data)
  },

  /** Campaigns by status, next scheduled send and message counts for the summary cards. */
  async summary(period: MessageSummaryPeriod = '7d'): Promise<EmailCampaignSummary> {
    return http.get<EmailCampaignSummary>(`/api/v1/email-campaigns/summary/${buildQuery({ period })}`)
  }
}

export default emailCampaignsApi

// ── Contact-list picker support (issue#109) ─────────────────────
// The campaign form picks imported contact lists; the full marketing-data
// surface for these lists (import, contacts, summaries) lands with issue#113.

export const emailContactListsApi = {
  /** Imported contact lists; `search` covers name and source. */
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<EmailContactListSummaryRow>> {
    return http.get<PaginatedResponse<EmailContactListSummaryRow>>(`/api/v1/email-contact-lists/${buildQuery(params)}`)
  }
}

/** The list row as the picker needs it (full row type arrives with issue#113). */
export interface EmailContactListSummaryRow {
  id: number
  name: string
  source: string
  consent_confirmed: boolean
  contact_count: number
  created_by: number | null
  created_at: string
  updated_at: string
}

