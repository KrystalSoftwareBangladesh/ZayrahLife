<script setup lang="ts">
import { computed, onMounted } from 'vue'
import StatCard from '@/components/admin/StatCard.vue'
import { useAdminAnalyticsStore, TRAFFIC_PERIOD_OPTIONS } from '@/stores/admin/analyticsStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

// Permission seam (issue #170): both reports are gated by the custom
// `view_analytics_report` permission (refresh re-reads the same reports).
const { can } = useAdminPermissions()

const analytics = useAdminAnalyticsStore()

onMounted(() => {
  void analytics.refresh()
})

const asOf = computed(() => {
  if (!analytics.liveVisitors?.as_of) return ''
  const date = new Date(analytics.liveVisitors.as_of)
  return Number.isNaN(date.getTime()) ? analytics.liveVisitors.as_of : date.toLocaleString()
})

const periodLabel = computed(() => {
  const report = analytics.traffic
  if (!report) return ''
  return `${new Date(report.period.start_date).toLocaleDateString()} – ${new Date(report.period.end_date).toLocaleDateString()}`
})

const maxChannelSessions = computed(() =>
  Math.max(1, ...(analytics.traffic?.channels ?? []).map(channel => channel.sessions))
)

const changePeriod = (event: Event) => {
  const value = Number((event.target as HTMLSelectElement).value)
  void analytics.fetchTraffic(value)
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Analytics</h1>
        <p class="text-gray-500 mt-1">Live visitors and the GA4 traffic report</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.viewAnalyticsReport)"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        :disabled="analytics.liveLoading || analytics.trafficLoading"
        @click="analytics.refresh()"
      >
        Refresh
      </button>
    </div>

    <div v-if="analytics.liveError" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ analytics.liveError }}
    </div>
    <div v-if="analytics.trafficError" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ analytics.trafficError }}
    </div>

    <!-- Live visitors -->
    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="text-lg font-semibold text-gray-900">Live visitors</h2>
          <p class="text-sm text-gray-500">
            Distinct sessions heartbeating in the last 90 seconds
            <span v-if="asOf">· as of {{ asOf }}</span>
          </p>
        </div>
        <p v-if="analytics.liveLoading" class="text-sm text-gray-500">Loading…</p>
        <p v-else class="text-4xl font-bold text-primary-700">
          {{ analytics.liveVisitors?.count ?? '—' }}
        </p>
      </div>
    </div>

    <!-- Traffic report -->
    <div class="bg-white rounded-lg shadow-sm border border-gray-200">
      <div class="px-6 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-gray-900">Traffic</h2>
          <p v-if="periodLabel" class="text-sm text-gray-500">{{ periodLabel }}</p>
        </div>
        <select
          :value="analytics.trafficDays"
          class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          @change="changePeriod"
        >
          <option v-for="option in TRAFFIC_PERIOD_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div class="p-6 space-y-6">
        <p v-if="analytics.trafficLoading" class="text-sm text-gray-500">Loading the traffic report…</p>

        <!-- Honest "not configured" state: real data, not an error. -->
        <div
          v-else-if="analytics.traffic && !analytics.traffic.configured"
          class="p-6 border border-dashed border-gray-300 rounded-lg text-center"
        >
          <p class="font-medium text-gray-700">Google Analytics is not connected for this deployment.</p>
          <p v-if="analytics.traffic.error" class="text-sm text-gray-500 mt-1">{{ analytics.traffic.error }}</p>
          <p class="text-sm text-gray-500 mt-1">
            Sessions, channels and countries appear here once GA4 is configured on the backend.
          </p>
        </div>

        <template v-else-if="analytics.traffic">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatCard
              title="Sessions"
              :value="String(analytics.traffic.total_sessions)"
              color="blue"
              icon="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
            <StatCard
              title="Conversion rate"
              :value="`${analytics.traffic.conversion_rate}%`"
              color="green"
              icon="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
            />
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 class="text-sm font-medium text-gray-700 mb-3">Top channels</h3>
              <div v-if="analytics.traffic.channels.length" class="space-y-2">
                <div v-for="channel in analytics.traffic.channels" :key="channel.channel">
                  <div class="flex items-center justify-between text-sm">
                    <span class="text-gray-700">{{ channel.channel }}</span>
                    <span class="text-gray-500">{{ channel.sessions }}</span>
                  </div>
                  <div class="h-2 bg-gray-100 rounded mt-1">
                    <div
                      class="h-2 bg-primary-500 rounded"
                      :style="{ width: `${Math.round((channel.sessions / maxChannelSessions) * 100)}%` }"
                    ></div>
                  </div>
                </div>
              </div>
              <p v-else class="text-sm text-gray-500">No sessions recorded in this period.</p>
            </div>

            <div>
              <h3 class="text-sm font-medium text-gray-700 mb-3">Top countries</h3>
              <div v-if="analytics.traffic.countries.length" class="space-y-2">
                <div
                  v-for="country in analytics.traffic.countries"
                  :key="country.country"
                  class="flex items-center justify-between text-sm py-1 border-b border-gray-100 last:border-0"
                >
                  <span class="text-gray-700">{{ country.country }}</span>
                  <span class="text-gray-500">{{ country.sessions }}</span>
                </div>
              </div>
              <p v-else class="text-sm text-gray-500">No sessions recorded in this period.</p>
            </div>
          </div>
        </template>

        <p v-else class="text-sm text-gray-500">No traffic data loaded yet.</p>
      </div>
    </div>
  </div>
</template>
