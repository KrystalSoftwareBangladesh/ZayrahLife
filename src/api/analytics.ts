import http from './http'
import type {
  AnalyticsEnvelope,
  LiveVisitorsReport,
  TrafficReport,
  VisitorHeartbeatRequest
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/** The HTTP client's thrown error shape (`{ message, status, data }`). */
interface ApiFailure {
  status?: number
  data?: unknown
}

/**
 * Analytics surface (`/api/v1/analytics/`): the public visitor heartbeat
 * and the two back-office reports. The heartbeat is anonymous — the
 * `session_id` is client-generated and never tied to an account.
 */
export const analyticsApi = {
  /**
   * Records a visitor presence ping (204). Failures are swallowed by
   * `useVisitorPresence`; callers should never surface them to visitors.
   */
  async heartbeat(data: VisitorHeartbeatRequest): Promise<void> {
    await http.post('/api/v1/analytics/heartbeat/', data)
  },

  /** Live visitor count for the admin dashboard. */
  async liveVisitors(): Promise<LiveVisitorsReport> {
    const response = await http.get<AnalyticsEnvelope<LiveVisitorsReport>>(
      '/api/v1/analytics/live-visitors/'
    )
    return response.data
  },

  /**
   * GA4 traffic report for the period. The API answers HTTP 503 with
   * `{ success, data: { configured: false, … } }` when GA4 is not set up
   * for the deployment — that body is real data and is returned as such,
   * not raised as an error.
   */
  async traffic(days?: number): Promise<TrafficReport> {
    try {
      const response = await http.get<AnalyticsEnvelope<TrafficReport>>(
        `/api/v1/analytics/traffic/${buildQuery({ days })}`
      )
      return response.data
    } catch (err) {
      const failure = err as ApiFailure
      const envelope = failure.data as AnalyticsEnvelope<TrafficReport> | undefined
      if (envelope?.data && envelope.data.configured === false) return envelope.data
      throw err
    }
  }
}

export default analyticsApi
