import http from './http'
import type {
  EmailCampaign,
  EmailCampaignListParams,
  EmailCampaignPreview,
  EmailCampaignRequest,
  EmailCampaignSendRequest,
  EmailCampaignSendResult,
  EmailCampaignSummary,
  EmailCampaignTestSendRequest,
  EmailCampaignUpdateRequest,
  EmailContact,
  EmailContactImportPreviewRequest,
  EmailContactImportReport,
  EmailContactImportRequest,
  EmailContactList,
  EmailContactListCreateRequest,
  EmailContactListCreateResult,
  EmailContactListSummary,
  EmailDoNotMessage,
  EmailDoNotMessageRequest,
  EmailLog,
  EmailLogListParams,
  EmailTemplate,
  EmailTemplateListParams,
  EmailTemplatePreview,
  EmailTemplatePreviewRequest,
  EmailTemplateRequest,
  EmailTemplateUpdateRequest,
  EmailUnsubscribeResponse,
  MessageDoNotMessageSummary,
  MessageLogSummary,
  MessageSummaryPeriod,
  PaginatedResponse,
  SendTestEmailRequest
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return
    if (Array.isArray(value)) {
      if (value.length > 0) query.set(key, value.join(','))
      return
    }
    query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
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

  /** Sends the campaign text to one address; the log row is the answer. */
  async testSend(id: number, data: EmailCampaignTestSendRequest): Promise<EmailLog> {
    return http.post<EmailLog>(`/api/v1/email-campaigns/${id}/test-send/`, data)
  },

  /** Campaigns by status, next scheduled send and message counts for the summary cards. */
  async summary(period: MessageSummaryPeriod = '7d'): Promise<EmailCampaignSummary> {
    return http.get<EmailCampaignSummary>(`/api/v1/email-campaigns/summary/${buildQuery({ period })}`)
  }
}

// ── Marketing data: contact lists, do-not-message, logs (issue#113) ─

export const emailContactListsApi = {
  /** Imported contact lists; `search` covers name and source. */
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<EmailContactList>> {
    return http.get<PaginatedResponse<EmailContactList>>(`/api/v1/email-contact-lists/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<EmailContactList> {
    return http.get<EmailContactList>(`/api/v1/email-contact-lists/${id}/`)
  },

  /**
   * Creates a list and imports its first addresses in one call (multipart so
   * a CSV/.xlsx `file` can ride along with `text`); the response adds the
   * import report of that first batch.
   */
  async create(data: EmailContactListCreateRequest): Promise<EmailContactListCreateResult> {
    return http.postForm<EmailContactListCreateResult>('/api/v1/email-contact-lists/', toFormData(data))
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/email-contact-lists/${id}/`)
  },

  /** What an import would do (this batch only); saves nothing. */
  async importPreview(data: EmailContactImportPreviewRequest): Promise<EmailContactImportReport> {
    return http.postForm<EmailContactImportReport>('/api/v1/email-contact-lists/import-preview/', toFormData(data))
  },

  /** The same preview for adding to one list: addresses already in it are not counted again. */
  async appendPreview(id: number, data: EmailContactImportPreviewRequest): Promise<EmailContactImportReport> {
    return http.postForm<EmailContactImportReport>(`/api/v1/email-contact-lists/${id}/import-preview/`, toFormData(data))
  },

  /** Appends addresses to a list; needs `consent_confirmed: true`. */
  async append(id: number, data: EmailContactImportRequest): Promise<EmailContactImportReport> {
    return http.postForm<EmailContactImportReport>(`/api/v1/email-contact-lists/${id}/import/`, toFormData(data))
  },

  /** The list's contacts, paginated; `search` covers address and name. */
  async contacts(id: number, params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<EmailContact>> {
    return http.get<PaginatedResponse<EmailContact>>(`/api/v1/email-contact-lists/${id}/contacts/${buildQuery(params)}`)
  },

  /** Number of imported lists and of addresses in them, for the summary cards. */
  async summary(): Promise<EmailContactListSummary> {
    return http.get<EmailContactListSummary>('/api/v1/email-contact-lists/summary/')
  }
}

export const emailDoNotMessageApi = {
  /** Addresses that never get promotional email; `search` covers address and note. */
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<EmailDoNotMessage>> {
    return http.get<PaginatedResponse<EmailDoNotMessage>>(`/api/v1/email-do-not-message/${buildQuery(params)}`)
  },

  async create(data: EmailDoNotMessageRequest): Promise<EmailDoNotMessage> {
    return http.post<EmailDoNotMessage>('/api/v1/email-do-not-message/', data)
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/email-do-not-message/${id}/`)
  },

  /** Blocked addresses and customers who opted out, for the summary cards. */
  async summary(): Promise<MessageDoNotMessageSummary> {
    return http.get<MessageDoNotMessageSummary>('/api/v1/email-do-not-message/summary/')
  }
}

export const emailLogsApi = {
  /** Read-only email log with `campaign`/`email_type`/`status`/`provider`/`search` filters. */
  async list(params: EmailLogListParams = {}): Promise<PaginatedResponse<EmailLog>> {
    return http.get<PaginatedResponse<EmailLog>>(`/api/v1/email-logs/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<EmailLog> {
    return http.get<EmailLog>(`/api/v1/email-logs/${id}/`)
  },

  /** Queues one test email; it is sent in the background — read the log for the outcome. */
  async sendTest(data: SendTestEmailRequest): Promise<EmailLog> {
    return http.post<EmailLog>('/api/v1/email-logs/send-test/', data)
  },

  /**
   * Counts by status for the summary cards. Follows the list's `email_type`,
   * `provider` and `search` filters but ignores `status`.
   */
  async summary(params: Pick<EmailLogListParams, 'email_type' | 'provider' | 'search'> & { period?: MessageSummaryPeriod } = {}): Promise<MessageLogSummary> {
    return http.get<MessageLogSummary>(`/api/v1/email-logs/summary/${buildQuery(params)}`)
  }
}

/**
 * The campaign email's unsubscribe link (signed, time-limited token). Works
 * signed-out; the mail client may POST directly with no body (RFC 8058).
 */
export const emailUnsubscribeApi = {
  /** The address a token names, for the confirmation page; changes nothing. */
  async verify(token: string): Promise<EmailUnsubscribeResponse> {
    return http.get<EmailUnsubscribeResponse>(`/api/v1/email/unsubscribe/${buildQuery({ token })}`)
  },

  /** Unsubscribes the token's address (opt-out flag or a do-not-email entry). */
  async unsubscribe(token: string): Promise<EmailUnsubscribeResponse> {
    return http.post<EmailUnsubscribeResponse>(`/api/v1/email/unsubscribe/${buildQuery({ token })}`)
  }
}

export default emailCampaignsApi
