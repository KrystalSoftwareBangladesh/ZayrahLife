<script setup lang="ts">
import { formatDateTime as formatDateTimeValue, formatPercent } from '@/utils/format'
import { onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import StatCard from '@/components/admin/StatCard.vue'
import FormInput from '@/components/admin/FormInput.vue'
import MessageTestSendModal from '@/components/marketing/MessageTestSendModal.vue'
import {
  MESSAGE_LOG_STATUS_OPTIONS,
  MESSAGE_SUMMARY_PERIOD_OPTIONS,
  SMS_TYPE_OPTIONS
} from '@/components/marketing/marketingLabels'
import { useSmsLogStore } from '@/stores/admin/smsLogStore'
import type { MessageLogStatus, MessageSummaryPeriod, SmsLog, SmsType } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const logStore = useSmsLogStore()
// Permission seam (issue #170): test-send and delivery pulls carry their
// own custom permissions (send_test_sms / check_sms_delivery).
const { can } = useAdminPermissions()

const searchQuery = ref('')
const typeFilter = ref<SmsType | ''>('')
const statusFilter = ref<MessageLogStatus[]>([])
const campaignFilter = ref('')
const providerFilter = ref('')
const periodFilter = ref<MessageSummaryPeriod>('7d')
const searchTimeout = ref<number | null>(null)

const showTestModal = ref(false)
const testRunning = ref(false)
const testError = ref('')
const checking = ref<number | null>(null)
const actionError = ref('')
const notice = ref('')

const columns = [
  { key: 'created', label: 'Created', width: '170px' },
  { key: 'recipient', label: 'To', width: '150px' },
  { key: 'message', label: 'Message', width: '230px' },
  { key: 'type', label: 'Type', width: '140px' },
  { key: 'status', label: 'Status', width: '140px' },
  { key: 'actions', label: 'Actions', width: '150px' }
]

onMounted(() => {
  void logStore.fetchLogs()
  void logStore.fetchSummary(periodFilter.value)
})

const applyFilters = () => {
  notice.value = ''
  void logStore.fetchLogs({
    search: searchQuery.value.trim() || undefined,
    sms_type: typeFilter.value || undefined,
    status: statusFilter.value.length > 0 ? [...statusFilter.value] : undefined,
    campaign: campaignFilter.value.trim() ? Number(campaignFilter.value.trim()) : undefined,
    provider: providerFilter.value.trim() || undefined,
    page: 1
  })
  void logStore.fetchSummary(periodFilter.value)
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () =>
  Boolean(
    searchQuery.value ||
    typeFilter.value ||
    statusFilter.value.length > 0 ||
    campaignFilter.value.trim() ||
    providerFilter.value.trim() ||
    periodFilter.value !== '7d'
  )

const clearFilters = () => {
  searchQuery.value = ''
  typeFilter.value = ''
  statusFilter.value = []
  campaignFilter.value = ''
  providerFilter.value = ''
  periodFilter.value = '7d'
  applyFilters()
}

const toggleStatus = (status: MessageLogStatus) => {
  const index = statusFilter.value.indexOf(status)
  if (index >= 0) statusFilter.value.splice(index, 1)
  else statusFilter.value.push(status)
  applyFilters()
}

const formatDateTime = (value: string | null) => formatDateTimeValue(value, { fallback: '-' })

const logStatusLabel = (row: { status: MessageLogStatus; status_label: string }): string =>
  row.status_label || MESSAGE_LOG_STATUS_OPTIONS.find(option => option.value === row.status)?.label || String(row.status)

const openTestModal = () => {
  testError.value = ''
  actionError.value = ''
  showTestModal.value = true
}

const runTestSend = async (address: string) => {
  testRunning.value = true
  testError.value = ''
  const result = await logStore.sendTest({ phone: address })
  testRunning.value = false

  if (result.success) {
    showTestModal.value = false
    notice.value = `Test SMS queued for ${address}; the outcome lands in this log.`
  } else {
    testError.value = result.error || 'Failed to queue the test SMS'
  }
}

const runCheckStatus = async (row: SmsLog, event?: Event) => {
  event?.stopPropagation()
  if (checking.value !== null) return
  checking.value = row.id
  actionError.value = ''
  notice.value = ''
  const result = await logStore.checkStatus(row.id)
  checking.value = null
  if (result.success) notice.value = `Delivery report refreshed for the SMS to ${row.recipient}.`
  else actionError.value = result.error || 'Failed to check the delivery status'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">SMS Logs</h1>
        <p class="text-gray-500 mt-1">Every promotional and transactional SMS the system sent</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.sendTestSms)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openTestModal"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Send Test
      </button>
    </div>

    <ErrorState
      v-if="logStore.error || actionError"
      :message="actionError || logStore.error || ''"
      @retry="logStore.fetchLogs()"
    />
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Messages" :value="logStore.summary?.total ?? 0" icon="file" />
      <StatCard title="Sent" :value="logStore.summary?.sent ?? 0" icon="check" />
      <StatCard
        title="Failed"
        :value="logStore.summary?.failed ?? 0"
        icon="alert"
        :color="logStore.summary?.failed ? 'red' : 'primary'"
      />
      <StatCard
        title="Failure rate"
        :value="logStore.summary?.failure_rate != null ? formatPercent(logStore.summary.failure_rate / 100, { decimals: 1 }) : '—'"
        icon="clock"
      />
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search recipient or message..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select
            v-model="typeFilter"
            class="w-48 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in SMS_TYPE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Campaign (id)</label>
          <FormInput v-model="campaignFilter" placeholder="Any" @change="applyFilters" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Provider</label>
          <FormInput v-model="providerFilter" placeholder="Any" @change="applyFilters" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Summary window</label>
          <select
            v-model="periodFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option v-for="option in MESSAGE_SUMMARY_PERIOD_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span class="text-sm font-medium text-gray-700">Status:</span>
        <button
          v-for="option in MESSAGE_LOG_STATUS_OPTIONS"
          :key="option.value"
          type="button"
          class="px-3 py-1 text-xs font-medium rounded-full border transition-colors"
          :class="statusFilter.includes(option.value)
            ? 'bg-primary-600 text-white border-primary-600'
            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'"
          @click="toggleStatus(option.value)"
        >
          {{ option.label }}
        </button>
        <button
          v-if="hasFilters()"
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="clearFilters"
        >
          Clear
        </button>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="logStore.logs"
      :loading="logStore.loading"
    >
      <template #created="{ row }">
        <div>
          <p class="text-xs">{{ formatDateTime(row.created_at) }}</p>
          <p v-if="row.sent_at" class="text-xs text-gray-500">Sent {{ formatDateTime(row.sent_at) }}</p>
        </div>
      </template>
      <template #recipient="{ row }">
        <div>
          <p class="text-gray-900 truncate max-w-[150px]">{{ row.recipient }}</p>
          <p class="text-xs text-gray-500">{{ row.sender_type }}</p>
        </div>
      </template>
      <template #message="{ row }">
        <div>
          <p class="text-gray-800 truncate max-w-[230px]">{{ row.message }}</p>
          <p v-if="row.error_message" class="text-xs text-red-600 truncate max-w-[230px]">{{ row.error_message }}</p>
        </div>
      </template>
      <template #type="{ row }">
        <p class="text-xs text-gray-700">{{ row.sms_type }}</p>
        <p v-if="row.campaign" class="text-xs text-gray-500">Campaign #{{ row.campaign }}</p>
      </template>
      <template #status="{ row }">
        <div>
          <StatusBadge :status="logStatusLabel(row)" size="sm" />
          <p v-if="row.provider_status" class="text-xs text-gray-500 mt-1">
            {{ row.provider_status }}
            <span v-if="row.delivery_checked_at"> · checked {{ formatDateTime(row.delivery_checked_at) }}</span>
          </p>
        </div>
      </template>
      <template #actions="{ row }">
        <div @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.checkSmsDelivery)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-60"
            :disabled="checking === row.id"
            @click="runCheckStatus(row, $event)"
          >
            {{ checking === row.id ? 'Checking...' : 'Check Status' }}
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="logStore.pagination.count > logStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!logStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="logStore.setPage(logStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ logStore.pagination.page }} of {{ Math.ceil(logStore.pagination.count / logStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!logStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="logStore.setPage(logStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <MessageTestSendModal
      :show="showTestModal"
      channel="sms"
      :submitting="testRunning"
      :error="testError"
      @close="showTestModal = false"
      @submit="runTestSend"
    />
  </div>
</template>
