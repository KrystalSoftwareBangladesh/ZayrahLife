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
 *
 * Storefront events probe (issue #138) — PARKED WITH EVIDENCE
 * ----------------------------------------------------------
 * Product-view / add-to-cart / checkout-success events are parked: the
 * shared backend exposes no event-ingestion surface beyond the heartbeat,
 * so there is nothing real to wire a `useAnalyticsEvents` composable to.
 * Evidence (read-only probes against the shared API, 2026-12-29, plus the
 * backend's own routes):
 *   - `analytics_api/views/v1/analytics.py` (`AnalyticsViewSet`) declares
 *     exactly three actions: `heartbeat` (POST), `live-visitors` (GET)
 *     and `traffic` (GET). There is no event model, serializer or route
 *     anywhere in `analytics_api`.
 *   - `GET /api/v1/analytics/heartbeat/` answers 405 (the route exists,
 *     POST-only), while `GET /api/v1/analytics/{events, event, pageview,
 *     page-views, views, interactions, log, logs, track, track-event,
 *     collect, visit, session}/` all answer 404.
 * What the heartbeat supports is already wired: anonymous visitor
 * presence via `src/composables/useVisitorPresence.ts` in `src/App.vue`.
 * If an events endpoint ever lands, `useAnalyticsEvents` (product views,
 * add-to-cart, checkout success) is the seam to add next to it.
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
