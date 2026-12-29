import http from './http'
import type {
  ApiError,
  MessageDoNotMessageSummary,
  MessageLogSummary,
  MessageSummaryPeriod,
  PaginatedResponse,
  SendTestSmsRequest,
  SmsCampaign,
  SmsCampaignListParams,
  SmsCampaignPreview,
  SmsCampaignRequest,
  SmsCampaignSendRequest,
  SmsCampaignSendResult,
  SmsCampaignSummary,
  SmsCampaignTestSendRequest,
  SmsCampaignUpdateRequest,
  SmsContact,
  SmsContactAppendRequest,
  SmsContactImportPreviewRequest,
  SmsContactImportReport,
  SmsContactList,
  SmsContactListCreateRequest,
  SmsContactListCreateResult,
  SmsContactListSummary,
  SmsDoNotMessage,
  SmsDoNotMessageRequest,
  SmsLog,
  SmsLogListParams,
  SmsTemplate,
  SmsTemplateListParams,
  SmsTemplatePreview,
  SmsTemplatePreviewRequest,
  SmsTemplateRequest,
  SmsTemplateUpdateRequest,
  TokenRefreshResponse
} from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://apizayrahlife.rkshaon.info'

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

/**
 * A contact import can carry a CSV/.xlsx file, which needs
 * `multipart/form-data` — something the shared JSON-only client cannot send
 * and which is owned outside this feature. This mirrors its bearer-token and
 * refresh handling for the upload calls only; the JSON calls go through
 * `http` as everywhere else. (Same documented pattern as `src/api/banners.ts`,
 * to be consolidated into a shared `postForm` later.)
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

  /** Sends the campaign text to one number; the log row is the answer. */
  async testSend(id: number, data: SmsCampaignTestSendRequest): Promise<SmsLog> {
    return http.post<SmsLog>(`/api/v1/sms-campaigns/${id}/test-send/`, data)
  },

  /** Campaigns by status, next scheduled send and message counts for the summary cards. */
  async summary(period: MessageSummaryPeriod = '7d'): Promise<SmsCampaignSummary> {
    return http.get<SmsCampaignSummary>(`/api/v1/sms-campaigns/summary/${buildQuery({ period })}`)
  }
}

// ── Marketing data: contact lists, do-not-message, logs (issue#113) ─

export const smsContactListsApi = {
  /** Imported contact lists; `search` covers name and source. */
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<SmsContactList>> {
    return http.get<PaginatedResponse<SmsContactList>>(`/api/v1/sms-contact-lists/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<SmsContactList> {
    return http.get<SmsContactList>(`/api/v1/sms-contact-lists/${id}/`)
  },

  /**
   * Creates a list and imports its first numbers in one call (multipart so a
   * CSV/.xlsx `file` can ride along with `text`); the response adds the import
   * report of that first batch.
   */
  async create(data: SmsContactListCreateRequest): Promise<SmsContactListCreateResult> {
    return sendForm<SmsContactListCreateResult>('POST', '/api/v1/sms-contact-lists/', toFormData(data))
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/sms-contact-lists/${id}/`)
  },

  /** What an import would do (this batch only); saves nothing. */
  async importPreview(data: SmsContactImportPreviewRequest): Promise<SmsContactImportReport> {
    return sendForm<SmsContactImportReport>('POST', '/api/v1/sms-contact-lists/import-preview/', toFormData(data))
  },

  /** The same preview for adding to one list: numbers already in it are not counted again. */
  async appendPreview(id: number, data: SmsContactImportPreviewRequest): Promise<SmsContactImportReport> {
    return sendForm<SmsContactImportReport>('POST', `/api/v1/sms-contact-lists/${id}/import-preview/`, toFormData(data))
  },

  /** Appends numbers to a list; needs `consent_confirmed: true`. */
  async append(id: number, data: SmsContactAppendRequest): Promise<SmsContactImportReport> {
    return sendForm<SmsContactImportReport>('POST', `/api/v1/sms-contact-lists/${id}/import/`, toFormData(data))
  },

  /** The list's contacts, paginated; `search` covers number and name. */
  async contacts(id: number, params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<SmsContact>> {
    return http.get<PaginatedResponse<SmsContact>>(`/api/v1/sms-contact-lists/${id}/contacts/${buildQuery(params)}`)
  },

  /** Number of imported lists and of numbers in them, for the summary cards. */
  async summary(): Promise<SmsContactListSummary> {
    return http.get<SmsContactListSummary>('/api/v1/sms-contact-lists/summary/')
  }
}

export const smsDoNotMessageApi = {
  /** Numbers that never get promotional SMS; `search` covers number and note. */
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<SmsDoNotMessage>> {
    return http.get<PaginatedResponse<SmsDoNotMessage>>(`/api/v1/sms-do-not-message/${buildQuery(params)}`)
  },

  async create(data: SmsDoNotMessageRequest): Promise<SmsDoNotMessage> {
    return http.post<SmsDoNotMessage>('/api/v1/sms-do-not-message/', data)
  },

  async remove(id: number): Promise<void> {
    await http.delete<void>(`/api/v1/sms-do-not-message/${id}/`)
  },

  /** Blocked numbers and customers who opted out, for the summary cards. */
  async summary(): Promise<MessageDoNotMessageSummary> {
    return http.get<MessageDoNotMessageSummary>('/api/v1/sms-do-not-message/summary/')
  }
}

export const smsLogsApi = {
  /** Read-only SMS log with `campaign`/`sms_type`/`status`/`provider`/`search` filters. */
  async list(params: SmsLogListParams = {}): Promise<PaginatedResponse<SmsLog>> {
    return http.get<PaginatedResponse<SmsLog>>(`/api/v1/sms-logs/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<SmsLog> {
    return http.get<SmsLog>(`/api/v1/sms-logs/${id}/`)
  },

  /** Queues one test SMS; it is sent in the background — read the log for the outcome. */
  async sendTest(data: SendTestSmsRequest): Promise<SmsLog> {
    return http.post<SmsLog>('/api/v1/sms-logs/send-test/', data)
  },

  /** Asks the gateway for this SMS's delivery report and stores it raw. */
  async checkStatus(id: number): Promise<SmsLog> {
    return http.post<SmsLog>(`/api/v1/sms-logs/${id}/check-status/`)
  },

  /**
   * Counts by status for the summary cards. Follows the list's `campaign`,
   * `sms_type`, `provider` and `search` filters but ignores `status`.
   */
  async summary(params: Pick<SmsLogListParams, 'campaign' | 'sms_type' | 'provider' | 'search'> & { period?: MessageSummaryPeriod } = {}): Promise<MessageLogSummary> {
    return http.get<MessageLogSummary>(`/api/v1/sms-logs/summary/${buildQuery(params)}`)
  }
}

export default smsCampaignsApi
