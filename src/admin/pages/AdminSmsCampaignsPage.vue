<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { formatDateTime as formatDateTimeValue } from '@/utils/format'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import StatCard from '@/components/admin/StatCard.vue'
import FormInput from '@/components/admin/FormInput.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import MessageCampaignFormModal, { type CampaignFormPayload } from '@/components/marketing/MessageCampaignFormModal.vue'
import MessageCampaignPreviewModal from '@/components/marketing/MessageCampaignPreviewModal.vue'
import MessageCampaignSendModal from '@/components/marketing/MessageCampaignSendModal.vue'
import MessageTestSendModal from '@/components/marketing/MessageTestSendModal.vue'
import { MESSAGE_CAMPAIGN_STATUS_OPTIONS } from '@/components/marketing/marketingLabels'
import {
  useSmsCampaignStore,
  type SmsSelectOption
} from '@/stores/admin/smsCampaignStore'
import { useSmsTemplateStore } from '@/stores/admin/smsTemplateStore'
import type {
  MessageCampaignStatus,
  SmsCampaign,
  SmsCampaignPreview,
  SmsCampaignRequest
} from '@/api/types'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const campaignStore = useSmsCampaignStore()
const templateStore = useSmsTemplateStore()
// Permission seam (issue #170): campaign lifecycle actions gate via the
// verified map (send/schedule/cancel/test-send share send_sms_campaign).
const { can } = useAdminPermissions()

const searchQuery = ref('')
const statusFilter = ref<MessageCampaignStatus | ''>('')
const searchTimeout = ref<number | null>(null)

const showFormModal = ref(false)
const selectedCampaign = ref<SmsCampaign | null>(null)
const submitting = ref(false)
const formError = ref('')

const showPreviewModal = ref(false)
const previewCampaign = ref<SmsCampaign | null>(null)
const previewResult = ref<SmsCampaignPreview | null>(null)

const showSendModal = ref(false)
const sendTarget = ref<SmsCampaign | null>(null)
const sendRunning = ref(false)
const sendError = ref('')

const showTestModal = ref(false)
const testTarget = ref<SmsCampaign | null>(null)
const testRunning = ref(false)
const testError = ref('')

const cancelTarget = ref<SmsCampaign | null>(null)
const cancelRunning = ref(false)
const actionError = ref('')

/** Success banner (e.g. warnings from a send) shown above the table. */
const notice = ref('')

const columns = [
  { key: 'name', label: 'Campaign', width: '230px' },
  { key: 'audience', label: 'Audience', width: '150px' },
  { key: 'size', label: 'Message', width: '140px' },
  { key: 'schedule', label: 'Schedule', width: '190px' },
  { key: 'status', label: 'Status', width: '120px' },
  { key: 'actions', label: 'Actions', width: '300px' }
]

const templateOptions = computed(() =>
  templateStore.templates.map(template => ({
    value: String(template.id),
    label: `${template.name} (${template.size.parts} part)`,
    body: template.body
  }))
)

const contactListOptions = computed<SmsSelectOption[]>(() => campaignStore.contactListOptions)
const customerOptions = computed<SmsSelectOption[]>(() => campaignStore.customerOptions)

onMounted(() => {
  void campaignStore.fetchCampaigns()
  void campaignStore.fetchSummary()
  void templateStore.fetchTemplates({ page_size: 100 })
  void campaignStore.loadContactListOptions()
  void campaignStore.loadCustomerOptions()
})

onUnmounted(() => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
})

const applyFilters = () => {
  notice.value = ''
  void campaignStore.fetchCampaigns({
    search: searchQuery.value.trim() || undefined,
    status: statusFilter.value || undefined,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || statusFilter.value)

const clearFilters = () => {
  searchQuery.value = ''
  statusFilter.value = ''
  applyFilters()
}

const formatDateTime = (value: string | null) => formatDateTimeValue(value, { fallback: '-' })

const statusOf = (campaign: SmsCampaign): MessageCampaignStatus => campaign.status

const canEdit = (campaign: SmsCampaign) =>
  ['DRAFT', 'SCHEDULED'].includes(statusOf(campaign)) && can(ADMIN_PERMISSIONS.changeSmsCampaign)
const canPreview = (campaign: SmsCampaign) => ['DRAFT', 'SCHEDULED'].includes(statusOf(campaign))
const canSend = (campaign: SmsCampaign) =>
  ['DRAFT', 'SCHEDULED'].includes(statusOf(campaign)) && can(ADMIN_PERMISSIONS.sendSmsCampaign)
const canCancel = (campaign: SmsCampaign) =>
  ['DRAFT', 'SCHEDULED', 'SENDING'].includes(statusOf(campaign)) && can(ADMIN_PERMISSIONS.sendSmsCampaign)

const audienceLabel = (campaign: SmsCampaign) => {
  if (campaign.audience_type === 'ALL') return 'All customers'
  if (campaign.audience_type === 'NONE') return `${campaign.contact_lists.length} list(s) only`
  return `${campaign.customers.length} selected`
}

const openCreateModal = () => {
  selectedCampaign.value = null
  formError.value = ''
  actionError.value = ''
  notice.value = ''
  showFormModal.value = true
}

const openEditModal = async (campaign: SmsCampaign, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  notice.value = ''
  const detail = await campaignStore.fetchCampaignDetail(campaign.id)
  if (!detail) return
  selectedCampaign.value = detail
  formError.value = ''
  showFormModal.value = true
}

const handleFormSubmit = async (payload: CampaignFormPayload) => {
  submitting.value = true
  formError.value = ''

  const request: SmsCampaignRequest = {
    name: payload.name,
    template: payload.template,
    message: payload.message,
    sender_type: (payload.sender_type as SmsCampaignRequest['sender_type']) ?? 'MASKED',
    audience_type: payload.audience_type,
    customers: payload.customers,
    contact_lists: payload.contact_lists
  }

  const result = selectedCampaign.value
    ? await campaignStore.updateCampaign(selectedCampaign.value.id, request)
    : await campaignStore.createCampaign(request)
  submitting.value = false

  if (result.success) {
    showFormModal.value = false
    notice.value = selectedCampaign.value
      ? 'Campaign updated.'
      : 'Draft campaign created — preview it before sending.'
  } else {
    formError.value = result.error || 'Failed to save the campaign'
  }
}

const openPreview = async (campaign: SmsCampaign, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  notice.value = ''
  previewCampaign.value = campaign
  previewResult.value = null
  showPreviewModal.value = true
  const result = await campaignStore.previewCampaign(campaign.id)
  if (result.success && result.result) {
    previewResult.value = result.result
  } else {
    showPreviewModal.value = false
    actionError.value = result.error || 'Failed to preview the campaign'
  }
}

const openSendModal = (campaign: SmsCampaign, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  notice.value = ''
  sendTarget.value = campaign
  sendError.value = ''
  showSendModal.value = true
}

const runSend = async (scheduledAt: string | null) => {
  if (!sendTarget.value || sendRunning.value) return
  sendRunning.value = true
  sendError.value = ''
  const result = await campaignStore.sendCampaign(
    sendTarget.value.id,
    scheduledAt ? { scheduled_at: scheduledAt } : {}
  )
  sendRunning.value = false

  if (result.success && result.result) {
    showSendModal.value = false
    showPreviewModal.value = false
    const warnings = result.result.warnings ?? []
    notice.value = scheduledAt
      ? `Campaign scheduled for ${formatDateTime(scheduledAt)}.`
      : 'Campaign send started.'
    if (warnings.length > 0) notice.value += ` Warnings: ${warnings.join(' ')}`
    sendTarget.value = null
  } else {
    sendError.value = result.error || 'Failed to send the campaign'
  }
}

const openTestModal = (campaign: SmsCampaign, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  testTarget.value = campaign
  testError.value = ''
  showTestModal.value = true
}

const runTestSend = async (address: string) => {
  if (!testTarget.value || testRunning.value) return
  testRunning.value = true
  testError.value = ''
  const result = await campaignStore.testSendCampaign(testTarget.value.id, address)
  testRunning.value = false

  if (result.success) {
    showTestModal.value = false
    notice.value = `Test SMS queued for ${address}; follow it in the SMS logs.`
    testTarget.value = null
  } else {
    testError.value = result.error || 'Failed to send the test SMS'
  }
}

const requestCancel = (campaign: SmsCampaign, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  notice.value = ''
  cancelTarget.value = campaign
}

const runCancel = async () => {
  if (!cancelTarget.value || cancelRunning.value) return
  cancelRunning.value = true
  const result = await campaignStore.cancelCampaign(cancelTarget.value.id)
  cancelRunning.value = false
  cancelTarget.value = null
  notice.value = result.success
    ? 'Campaign cancelled; it stays as a record.'
    : ''
  if (!result.success) actionError.value = result.error || 'Failed to cancel the campaign'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">SMS Campaigns</h1>
        <p class="text-gray-500 mt-1">Bulk promotional SMS — preview before you send</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addSmsCampaign)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreateModal"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Campaign
      </button>
    </div>

    <ErrorState
      v-if="campaignStore.error || actionError"
      :message="actionError || campaignStore.error || ''"
      @retry="campaignStore.fetchCampaigns()"
    />
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Campaigns" :value="campaignStore.summary?.total ?? campaignStore.pagination.count" icon="file" />
      <StatCard
        title="Next scheduled"
        :value="campaignStore.summary?.next_scheduled_at ? formatDateTime(campaignStore.summary.next_scheduled_at) : '—'"
        icon="clock"
      />
      <StatCard title="Messages sent" :value="campaignStore.summary?.messages.sent ?? 0" icon="check" />
      <StatCard
        title="Messages failed"
        :value="campaignStore.summary?.messages.failed ?? 0"
        icon="alert"
        :color="campaignStore.summary?.messages.failed ? 'red' : 'primary'"
      />
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search by name..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            v-model="statusFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in MESSAGE_CAMPAIGN_STATUS_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <button
          v-if="hasFilters()"
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="clearFilters"
        >
          Clear
        </button>
        <div class="text-sm text-gray-500 ml-auto">
          {{ campaignStore.pagination.count }} campaigns
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="campaignStore.campaigns"
      :loading="campaignStore.loading"
    >
      <template #name="{ row }">
        <div>
          <p class="font-medium text-gray-900">{{ row.name }}</p>
          <p class="text-xs text-gray-500 truncate max-w-[220px]">{{ row.message }}</p>
        </div>
      </template>
      <template #audience="{ row }">
        <div class="text-xs">
          <p>{{ audienceLabel(row) }}</p>
          <p class="text-gray-500">
            {{ row.progress.sent }} sent · {{ row.progress.failed }} failed
          </p>
        </div>
      </template>
      <template #size="{ row }">
        <div class="text-xs">
          <p class="font-medium">{{ row.size.characters }} characters</p>
          <p class="text-gray-500">{{ row.size.encoding }} · {{ row.size.parts }} part(s)</p>
        </div>
      </template>
      <template #schedule="{ row }">
        <div class="text-xs">
          <p v-if="row.scheduled_at">Scheduled {{ formatDateTime(row.scheduled_at) }}</p>
          <p v-if="row.started_at">Started {{ formatDateTime(row.started_at) }}</p>
          <p v-if="row.finished_at" class="text-gray-500">Finished {{ formatDateTime(row.finished_at) }}</p>
          <p v-if="!row.scheduled_at && !row.started_at && !row.finished_at" class="text-gray-500">—</p>
        </div>
      </template>
      <template #status="{ row }">
        <div class="flex items-center gap-1.5">
          <StatusBadge :status="statusOf(row)" size="sm" />
          <span
            v-if="row.stalled"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 text-red-800"
            title="The dispatcher is overdue for this campaign"
          >
            Stalled
          </span>
        </div>
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="canPreview(row)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openPreview(row, $event)"
          >
            Preview
          </button>
          <button
            v-if="canEdit(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEditModal(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="canSend(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
            @click="openSendModal(row, $event)"
          >
            Send
          </button>
          <button
            v-if="canSend(row)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openTestModal(row, $event)"
          >
            Test
          </button>
          <button
            v-if="canCancel(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestCancel(row, $event)"
          >
            Cancel
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="campaignStore.pagination.count > campaignStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!campaignStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="campaignStore.setPage(campaignStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ campaignStore.pagination.page }} of {{ Math.ceil(campaignStore.pagination.count / campaignStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!campaignStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="campaignStore.setPage(campaignStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <MessageCampaignFormModal
      :show="showFormModal"
      channel="sms"
      :campaign="selectedCampaign"
      :template-options="templateOptions"
      :contact-list-options="contactListOptions"
      :customer-options="customerOptions"
      :submitting="submitting"
      :error="formError"
      @close="showFormModal = false"
      @submit="handleFormSubmit"
      @search-customers="campaignStore.loadCustomerOptions($event)"
    />

    <MessageCampaignPreviewModal
      :show="showPreviewModal"
      :title="previewCampaign ? `Preview — ${previewCampaign.name}` : 'Campaign Preview'"
      channel="sms"
      :preview="previewResult"
      @close="showPreviewModal = false"
    >
      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showPreviewModal = false"
        >
          Close
        </button>
        <button
          v-if="previewCampaign && canSend(previewCampaign)"
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="openTestModal(previewCampaign)"
        >
          Test Send
        </button>
        <button
          v-if="previewCampaign && canSend(previewCampaign)"
          type="button"
          class="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700"
          @click="openSendModal(previewCampaign)"
        >
          Send…
        </button>
      </template>
    </MessageCampaignPreviewModal>

    <MessageCampaignSendModal
      :show="showSendModal"
      :campaign-name="sendTarget?.name ?? ''"
      :submitting="sendRunning"
      :error="sendError"
      @close="showSendModal = false"
      @submit="runSend"
    />

    <MessageTestSendModal
      :show="showTestModal"
      channel="sms"
      :submitting="testRunning"
      :error="testError"
      @close="showTestModal = false"
      @submit="runTestSend"
    />

    <ConfirmModal
      :show="!!cancelTarget"
      title="Cancel Campaign"
      message="Stop this campaign? Customers not yet messaged are not messaged; the campaign stays as a record."
      confirm-text="Cancel Campaign"
      variant="danger"
      @confirm="runCancel"
      @cancel="cancelTarget = null"
    />
  </div>
</template>
