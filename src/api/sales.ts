import http from './http'
import type {
  PaginatedResponse,
  RecentOrderSummary,
  ReportEnvelope,
  SaleChannelsResponse,
  SaleCountSummary,
  SaleCreateRequest,
  SaleDetail,
  SaleList,
  SaleListParams,
  SalePendingCount,
  SaleStatusesResponse,
  SaleUpdateRequest,
  SalesByBrandReport,
  SalesByCategoryReport,
  SalesPerformanceReport
} from './types'

function buildQueryString(params: SaleListParams): string {
  const query = new URLSearchParams()

  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)
  if (params.status) query.set('status', params.status)
  if (params.customer) query.set('customer', String(params.customer))
  if (params.channel) query.set('channel', params.channel)
  if (params.start_date) query.set('start_date', params.start_date)
  if (params.end_date) query.set('end_date', params.end_date)
  if (params.ordering) query.set('ordering', params.ordering)

  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/** Optional filters of `GET /api/v1/sales/reports/performance/`. */
export interface SalesPerformanceParams {
  /** Reporting window in days (1–365). Backend default: 90. */
  days?: number
  channel?: string
  customer?: number
  status?: string
}

function buildReportQuery(params: Record<string, number | string | undefined>): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

export const salesApi = {
  async getChannels(): Promise<SaleChannelsResponse> {
    return http.get<SaleChannelsResponse>('/api/v1/sales/channels/')
  },

  async getStatuses(): Promise<SaleStatusesResponse> {
    return http.get<SaleStatusesResponse>('/api/v1/sales/statuses/')
  },

  async list(params: SaleListParams = {}): Promise<PaginatedResponse<SaleList>> {
    const queryString = buildQueryString(params)
    return http.get<PaginatedResponse<SaleList>>(`/api/v1/sales/${queryString}`)
  },

  async getById(id: number | string): Promise<SaleDetail> {
    return http.get<SaleDetail>(`/api/v1/sales/${id}/`)
  },

  async create(data: SaleCreateRequest): Promise<SaleDetail> {
    return http.post<SaleDetail>('/api/v1/sales/', data)
  },

  async update(id: number | string, data: SaleUpdateRequest): Promise<SaleDetail> {
    return http.patch<SaleDetail>(`/api/v1/sales/${id}/`, data)
  },

  async replace(id: number | string, data: SaleUpdateRequest): Promise<SaleDetail> {
    return http.put<SaleDetail>(`/api/v1/sales/${id}/`, data)
  },

  async delete(id: number | string): Promise<void> {
    return http.delete(`/api/v1/sales/${id}/`)
  },

  // ── Admin order actions (issue #145) ─────────────────────────

  /**
   * Marks a delivered Cash on Delivery website sale as collected
   * (`POST /api/v1/sales/{id}/mark-paid/`, perm `sale_api.collect_sale_payment`)
   * and answers the refreshed sale — including `payment_status: 'COLLECTED'`
   * and the generated `collection_transaction`. The schema documents a
   * `SaleDetailRequest` body for the route (a generator artifact of the
   * shared ViewSet), but the action reads nothing from it, so an empty
   * object is sent to satisfy the "required body".
   */
  async markPaid(id: number | string): Promise<SaleDetail> {
    return http.post<SaleDetail>(`/api/v1/sales/${id}/mark-paid/`, {})
  },

  /**
   * Staff invoice PDF (`GET /api/v1/sales/{id}/invoice/`, perm `view_sale`):
   * the full invoice, or the order summary for a pending or cancelled order.
   * The filename comes from `Content-Disposition`.
   */
  async downloadInvoice(id: number | string): Promise<{ blob: Blob; filename: string | null }> {
    return http.getBlob(`/api/v1/sales/${id}/invoice/`)
  },

  /**
   * Staff packing-slip PDF (`GET /api/v1/sales/{id}/packing-slip/`, perm
   * `view_sale`): items and ship-to details only — never prices, notes,
   * billing or accounting data. Prints the cash to collect for an unpaid
   * Cash on Delivery order.
   */
  async downloadPackingSlip(id: number | string): Promise<{ blob: Blob; filename: string | null }> {
    return http.getBlob(`/api/v1/sales/${id}/packing-slip/`)
  },

  // ── Reporting (issue #129) ───────────────────────────────────

  /** Active sales counted per status (`GET /api/v1/sales/summary/`). */
  async countSummary(): Promise<ReportEnvelope<SaleCountSummary>> {
    return http.get<ReportEnvelope<SaleCountSummary>>('/api/v1/sales/summary/')
  },

  /** Pending-order count (`GET /api/v1/sales/pending-count/`). */
  async pendingCount(): Promise<ReportEnvelope<SalePendingCount>> {
    return http.get<ReportEnvelope<SalePendingCount>>('/api/v1/sales/pending-count/')
  },

  /** Orders/revenue totals vs. the previous period, plus a daily trend. */
  async performanceReport(params: SalesPerformanceParams = {}): Promise<ReportEnvelope<SalesPerformanceReport>> {
    return http.get<ReportEnvelope<SalesPerformanceReport>>(
      `/api/v1/sales/reports/performance/${buildReportQuery({
        days: params.days,
        channel: params.channel,
        customer: params.customer,
        status: params.status
      })}`
    )
  },

  /** Sales amount per top-level product category for the period. */
  async salesByCategory(days?: number): Promise<ReportEnvelope<SalesByCategoryReport>> {
    return http.get<ReportEnvelope<SalesByCategoryReport>>(
      `/api/v1/sales/reports/by-category/${buildReportQuery({ days })}`
    )
  },

  /** Sales amount per product brand for the period. */
  async salesByBrand(days?: number): Promise<ReportEnvelope<SalesByBrandReport>> {
    return http.get<ReportEnvelope<SalesByBrandReport>>(
      `/api/v1/sales/reports/by-brand/${buildReportQuery({ days })}`
    )
  },

  /** The 5 most recently placed active sales (`GET /api/v1/sales/recent/`). */
  async recentOrders(): Promise<ReportEnvelope<RecentOrderSummary[]>> {
    return http.get<ReportEnvelope<RecentOrderSummary[]>>('/api/v1/sales/recent/')
  }
}

export default salesApi
