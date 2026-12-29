import http from './http'
import type {
  CustomerAddress,
  CustomerCart,
  CustomerOverviewReport,
  CustomerProfileList,
  CustomerProfileDetail,
  CustomerCreateRequest,
  CustomerPhoneChangeRequest,
  CustomerSummary,
  CustomerUpdateRequest,
  CustomerVerificationFlags,
  CustomerListParams,
  CustomerSignupReport,
  CustomerWishlistItem,
  PaginatedResponse,
  PhoneVerificationRecord,
  ReportEnvelope,
  SmsMarketingPreferences,
  SmsMarketingPreferencesUpdate
} from './types'

function buildQueryString(params: CustomerListParams): string {
  const query = new URLSearchParams()
  
  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)
  if (params.ordering) query.set('ordering', params.ordering)
  if (params.customer_type) query.set('customer_type', params.customer_type)
  if (params.is_active !== undefined) query.set('is_active', String(params.is_active))
  
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

export const customersApi = {
  async list(params: CustomerListParams = {}): Promise<PaginatedResponse<CustomerProfileList>> {
    const queryString = buildQueryString(params)
    return http.get<PaginatedResponse<CustomerProfileList>>(`/api/v1/customers/${queryString}`)
  },

  async getById(id: number): Promise<CustomerProfileDetail> {
    return http.get<CustomerProfileDetail>(`/api/v1/customers/${id}/`)
  },

  async create(data: CustomerCreateRequest): Promise<CustomerProfileDetail> {
    return http.post<CustomerProfileDetail>('/api/v1/customers/', data)
  },

  async update(id: number, data: CustomerUpdateRequest): Promise<CustomerProfileDetail> {
    return http.patch<CustomerProfileDetail>(`/api/v1/customers/${id}/`, data)
  },

  async delete(id: number): Promise<void> {
    return http.delete(`/api/v1/customers/${id}/`)
  },

  // ── Customer 360 detail tabs (issue #147) ────────────────────

  /** LTV / AOV / order counts / return rate / last order (read-only). */
  async getSummary(id: number): Promise<CustomerSummary> {
    return http.get<CustomerSummary>(`/api/v1/customers/${id}/summary/`)
  },

  /** The customer's live cart (read-only). */
  async getCart(id: number): Promise<CustomerCart> {
    return http.get<CustomerCart>(`/api/v1/customers/${id}/cart/`)
  },

  /** The customer's wishlist (paginated). */
  async getWishlist(id: number, params: { page?: number; page_size?: number } = {}): Promise<PaginatedResponse<CustomerWishlistItem>> {
    const query = new URLSearchParams()
    if (params.page) query.set('page', String(params.page))
    if (params.page_size) query.set('page_size', String(params.page_size))
    const queryStr = query.toString()
    return http.get<PaginatedResponse<CustomerWishlistItem>>(`/api/v1/customers/${id}/wishlist/${queryStr ? `?${queryStr}` : ''}`)
  },

  /** Saved billing/shipping addresses (bare array). */
  async getAddresses(id: number): Promise<CustomerAddress[]> {
    return http.get<CustomerAddress[]>(`/api/v1/customers/${id}/addresses/`)
  },

  /** Email/phone verification flags. */
  async getVerification(id: number): Promise<CustomerVerificationFlags> {
    return http.get<CustomerVerificationFlags>(`/api/v1/customers/${id}/verification/`)
  },

  /**
   * Phone-verification code history for the customer's user account
   * (`GET /api/v1/phone-verifications/?user=`, read-only; never the codes).
   */
  async getPhoneVerificationHistory(userId: number, params: { page?: number; page_size?: number } = {}): Promise<PaginatedResponse<PhoneVerificationRecord>> {
    const query = new URLSearchParams()
    query.set('user', String(userId))
    if (params.page) query.set('page', String(params.page))
    if (params.page_size) query.set('page_size', String(params.page_size))
    return http.get<PaginatedResponse<PhoneVerificationRecord>>(`/api/v1/phone-verifications/?${query.toString()}`)
  },

  /**
   * Changes the account role CUSTOMER → STAFF (perm
   * `customer_api.convert_customer_to_staff`); keeps profile, orders, cart
   * and addresses, assigns no group, and cannot be undone here.
   */
  async convertToStaff(id: number): Promise<CustomerProfileDetail> {
    return http.post<CustomerProfileDetail>(`/api/v1/customers/${id}/convert-to-staff/`)
  },

  /**
   * Replaces the account's login phone (`PATCH /api/v1/customers/{id}/phone/`,
   * perms `customer_api.view_customerprofile` + `customer_api.change_customer_phone`).
   * Stored form (e.g. +8801712345678), cannot be blank, must be unique, and
   * starts unverified. Refused for staff/owner accounts.
   */
  async changePhone(id: number, data: CustomerPhoneChangeRequest): Promise<CustomerProfileDetail> {
    return http.patch<CustomerProfileDetail>(`/api/v1/customers/${id}/phone/`, data)
  },

  // ── Promotional SMS preference (self-service) ─────────────────

  /** The signed-in customer's own promotional-SMS preference. */
  async getSmsPreferences(): Promise<SmsMarketingPreferences> {
    return http.get<SmsMarketingPreferences>('/api/v1/customers/me/sms-preferences/')
  },

  /** Updates the opt-out flag; the backend records who changed it and when. */
  async updateSmsPreferences(data: SmsMarketingPreferencesUpdate): Promise<SmsMarketingPreferences> {
    return http.patch<SmsMarketingPreferences>('/api/v1/customers/me/sms-preferences/', data)
  },

  // ── Reporting (issue #129) ───────────────────────────────────

  /**
   * Customer counts, conversion/repeat and reachability rates
   * (`GET /api/v1/customers/reports/overview/`), answered bare (no
   * `{ success, data }` envelope).
   */
  async reportsOverview(): Promise<CustomerOverviewReport> {
    return http.get<CustomerOverviewReport>('/api/v1/customers/reports/overview/')
  },

  /** Day-by-day signup counts for the period (`GET /api/v1/customers/reports/new-customers/`). */
  async newCustomersReport(days?: number): Promise<ReportEnvelope<CustomerSignupReport>> {
    const query = days !== undefined ? `?days=${days}` : ''
    return http.get<ReportEnvelope<CustomerSignupReport>>(
      `/api/v1/customers/reports/new-customers/${query}`
    )
  }
}

export default customersApi
