import { defineStore } from 'pinia'
import { ref } from 'vue'
import { analyticsApi } from '@/api/analytics'
import { formatApiError } from '@/utils/apiErrors'
import type { LiveVisitorsReport, TrafficReport } from '@/api/types'

/** Period choices offered by the traffic report (`days`, 1–365). */
export const TRAFFIC_PERIOD_OPTIONS = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' }
]

/**
 * Back-office analytics state. The traffic report's `configured: false`
 * body ("GA4 not connected") is kept as data and rendered as an honest
 * empty state — only real request failures land in `error`.
 */
export const useAdminAnalyticsStore = defineStore('adminAnalytics', () => {
  const liveVisitors = ref<LiveVisitorsReport | null>(null)
  const liveLoading = ref(false)
  const liveError = ref<string | null>(null)

  const traffic = ref<TrafficReport | null>(null)
  const trafficDays = ref(30)
  const trafficLoading = ref(false)
  const trafficError = ref<string | null>(null)

  async function fetchLiveVisitors(): Promise<void> {
    liveLoading.value = true
    liveError.value = null
    try {
      liveVisitors.value = await analyticsApi.liveVisitors()
    } catch (err) {
      liveError.value = formatApiError(err, 'Failed to load live visitors')
      liveVisitors.value = null
    } finally {
      liveLoading.value = false
    }
  }

  async function fetchTraffic(days: number = trafficDays.value): Promise<void> {
    trafficLoading.value = true
    trafficError.value = null
    trafficDays.value = days
    try {
      traffic.value = await analyticsApi.traffic(days)
    } catch (err) {
      trafficError.value = formatApiError(err, 'Failed to load the traffic report')
      traffic.value = null
    } finally {
      trafficLoading.value = false
    }
  }

  /** Reloads both reports (dashboard refresh button). */
  async function refresh(): Promise<void> {
    await Promise.all([fetchLiveVisitors(), fetchTraffic(trafficDays.value)])
  }

  return {
    liveVisitors,
    liveLoading,
    liveError,
    traffic,
    trafficDays,
    trafficLoading,
    trafficError,
    fetchLiveVisitors,
    fetchTraffic,
    refresh
  }
})
