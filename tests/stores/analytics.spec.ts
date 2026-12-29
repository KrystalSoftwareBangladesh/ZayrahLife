import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { analyticsApi } from '@/api/analytics'
import { useAdminAnalyticsStore } from '@/stores/admin/analyticsStore'
import { apiError } from '../helpers'
import type { LiveVisitorsReport, TrafficReport } from '@/api/types'

vi.mock('@/api/analytics', () => ({
  analyticsApi: {
    heartbeat: vi.fn(),
    liveVisitors: vi.fn(),
    traffic: vi.fn()
  }
}))

function trafficReport(configured: boolean): TrafficReport {
  return {
    configured,
    error: configured ? null : 'GA4 is not configured for this deployment.',
    period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
    total_sessions: configured ? 120 : 0,
    conversion_rate: configured ? 2.5 : 0,
    channels: configured ? [{ channel: 'Organic Search', sessions: 80 }] : [],
    countries: configured ? [{ country: 'Bangladesh', sessions: 60 }] : []
  }
}

describe('admin analytics store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads the live visitor report', async () => {
    const report: LiveVisitorsReport = { count: 4, as_of: '2026-12-29T10:00:00Z' }
    vi.mocked(analyticsApi.liveVisitors).mockResolvedValue(report)

    const store = useAdminAnalyticsStore()
    await store.fetchLiveVisitors()

    expect(store.liveVisitors).toEqual(report)
    expect(store.liveError).toBeNull()
  })

  it('keeps the "not configured" traffic body as real data, not an error', async () => {
    vi.mocked(analyticsApi.traffic).mockResolvedValue(trafficReport(false))

    const store = useAdminAnalyticsStore()
    await store.fetchTraffic(7)

    expect(store.trafficDays).toBe(7)
    expect(analyticsApi.traffic).toHaveBeenCalledWith(7)
    expect(store.traffic?.configured).toBe(false)
    expect(store.traffic?.error).toContain('not configured')
    expect(store.trafficError).toBeNull()
  })

  it('maps a real request failure to the error state', async () => {
    vi.mocked(analyticsApi.traffic).mockRejectedValue(apiError('Server exploded', null, 500))

    const store = useAdminAnalyticsStore()
    await store.fetchTraffic()

    expect(store.traffic).toBeNull()
    expect(store.trafficError).toBe('Server exploded')
  })

  it('refreshes both reports together', async () => {
    vi.mocked(analyticsApi.liveVisitors).mockResolvedValue({ count: 1, as_of: '2026-12-29T10:00:00Z' })
    vi.mocked(analyticsApi.traffic).mockResolvedValue(trafficReport(true))

    const store = useAdminAnalyticsStore()
    await store.refresh()

    expect(analyticsApi.liveVisitors).toHaveBeenCalledTimes(1)
    expect(analyticsApi.traffic).toHaveBeenCalledWith(30)
    expect(store.traffic?.total_sessions).toBe(120)
  })
})
