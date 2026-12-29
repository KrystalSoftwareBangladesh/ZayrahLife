<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import CampaignFormModal from '@/components/campaign/CampaignFormModal.vue'
import CampaignPreviewModal from '@/components/campaign/CampaignPreviewModal.vue'
import {
  useAdminCampaignStore,
  CAMPAIGN_PHASES,
  type CampaignResultSummary
} from '@/stores/admin/campaignStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type {
  CampaignConflict,
  CampaignCreateRequest,
  CampaignDetail,
  CampaignList,
  CampaignPhase,
  CampaignPublishResult,
  CampaignUpdateRequest
} from '@/api/types'

const campaignStore = useAdminCampaignStore()
// Permission seam (issue #123): see useAdminPermissions docs.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const phaseFilter = ref<CampaignPhase | ''>('')
const searchTimeout = ref<number | null>(null)

const showFormModal = ref(false)
const selectedCampaign = ref<CampaignDetail | null>(null)
const submitting = ref(false)
const formError = ref('')
const formConflicts = ref<CampaignConflict[]>([])

const showResultModal = ref(false)
const resultTitle = ref('')
const resultSummary = ref<CampaignResultSummary | null>(null)

const showPublishModal = ref(false)
const publishTarget = ref<CampaignList | null>(null)
const publishStartNow = ref(false)
const publishError = ref('')

const confirmAction = ref<{ type: 'cancel' | 'clone' | 'refresh' | 'delete'; campaign: CampaignList } | null>(null)
const confirmRunning = ref(false)
const actionError = ref('')

const confirmCopy = computed((): { title: string; message: string; confirmText: string; variant: 'danger' | 'warning' | 'primary' } => {
  switch (confirmAction.value?.type) {
    case 'cancel':
      return {
        title: 'Cancel Campaign',
        message: 'End this campaign now? Prices, banners and its page stop applying; nothing is deleted.',
        confirmText: 'Cancel Campaign',
        variant: 'danger'
      }
    case 'clone':
      return {
        title: 'Clone Campaign',
        message: 'Clone this campaign into a new draft with the same rule and selection (no dates)?',
        confirmText: 'Clone',
        variant: 'primary'
      }
    case 'delete':
      return {
        title: 'Delete Campaign',
        message: 'Delete this draft campaign? This cannot be undone.',
        confirmText: 'Delete',
        variant: 'danger'
      }
    default:
      return {
        title: 'Refresh Products',
        message: 'Re-resolve the product list of this campaign now? Products in another campaign are kept out.',
        confirmText: 'Refresh',
        variant: 'primary'
      }
  }
})

const columns = [
  { key: 'name', label: 'Campaign', width: '230px' },
  { key: 'rule', label: 'Rule', width: '110px' },
  { key: 'window', label: 'Window', width: '210px' },
  { key: 'products', label: 'Products', width: '150px' },
  { key: 'phase', label: 'Phase', width: '120px' },
  { key: 'actions', label: 'Actions', width: '320px' }
]

onMounted(() => {
  void campaignStore.fetchCampaigns()
})

onUnmounted(() => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
})

const applyFilters = () => {
  void campaignStore.fetchCampaigns({
    search: searchQuery.value.trim() || undefined,
    phase: phaseFilter.value || undefined,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || phaseFilter.value)

const clearFilters = () => {
  searchQuery.value = ''
  phaseFilter.value = ''
  applyFilters()
}

// The phase is always the backend's own computed field — never derived here.
const phaseOf = (campaign: CampaignList): CampaignPhase => campaign.phase

const canEdit = (campaign: CampaignList) => ['DRAFT', 'SCHEDULED', 'LIVE'].includes(phaseOf(campaign))
// Permission seam (issue #123): publish/refresh share the publish permission,
// cancel and delete their own; the phase rules stay authoritative.
const canPublish = (campaign: CampaignList) =>
  can(ADMIN_PERMISSIONS.publishCampaign) && phaseOf(campaign) === 'DRAFT'
const canRefresh = (campaign: CampaignList) =>
  can(ADMIN_PERMISSIONS.publishCampaign) && ['SCHEDULED', 'LIVE'].includes(phaseOf(campaign))
const canCancel = (campaign: CampaignList) =>
  can(ADMIN_PERMISSIONS.cancelCampaign) && ['SCHEDULED', 'LIVE'].includes(phaseOf(campaign))
/** The API only deletes drafts; a published campaign is cancelled instead. */
const canDelete = (campaign: CampaignList) =>
  can(ADMIN_PERMISSIONS.deleteCampaign) && phaseOf(campaign) === 'DRAFT'

const formatDateTime = (value: string | null) => {
  return value
    ? new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '-'
}

const formatRule = (campaign: CampaignList) => {
  return campaign.discount_type === 'PERCENTAGE'
    ? `${Number(campaign.discount_value)}% off`
    : `৳${Number(campaign.discount_value)} off`
}

const summaryFromPublish = (result: CampaignPublishResult): CampaignResultSummary => ({
  matched: result.product_count,
  discounted: result.discounted_count,
  skipped: result.left_out,
  datesChecked: null
})

const openCreateModal = () => {
  selectedCampaign.value = null
  formError.value = ''
  formConflicts.value = []
  actionError.value = ''
  showFormModal.value = true
}

const openEditModal = async (campaign: CampaignList) => {
  actionError.value = ''
  const detail = await campaignStore.fetchCampaignDetail(campaign.id)
  if (!detail) return
  selectedCampaign.value = detail
  formError.value = ''
  formConflicts.value = []
  showFormModal.value = true
}

const handleRowClick = (campaign: CampaignList) => {
  if (canEdit(campaign)) void openEditModal(campaign)
  else void openPreview(campaign)
}

const handleFormSubmit = async (payload: CampaignCreateRequest | CampaignUpdateRequest) => {
  submitting.value = true
  formError.value = ''
  formConflicts.value = []

  if (selectedCampaign.value) {
    const result = await campaignStore.updateCampaign(selectedCampaign.value.id, payload)
    submitting.value = false
    if (result.success && result.result) {
      showFormModal.value = false
      if (result.result.left_out.length > 0) {
        resultTitle.value = 'Products kept out'
        resultSummary.value = {
          matched: result.result.product_count,
          discounted: result.result.discounted_count,
          skipped: result.result.left_out,
          datesChecked: null
        }
        showResultModal.value = true
      }
    } else {
      formError.value = result.error || 'Failed to save the campaign'
      formConflicts.value = result.conflicts ?? []
    }
    return
  }

  const result = await campaignStore.createCampaign(payload as CampaignCreateRequest)
  submitting.value = false
  if (result.success) {
    showFormModal.value = false
  } else {
    formError.value = result.error || 'Failed to create the campaign'
  }
}

const openPreview = async (campaign: CampaignList) => {
  actionError.value = ''
  const result = await campaignStore.previewCampaign(campaign.id)
  if (result.success && result.result) {
    resultTitle.value = `Preview — ${campaign.name}`
    resultSummary.value = {
      matched: result.result.matched_count,
      discounted: result.result.discounted_count,
      skipped: result.result.skipped,
      datesChecked: result.result.dates_checked
    }
    showResultModal.value = true
  } else {
    actionError.value = result.error || 'Failed to preview the campaign'
  }
}

const openPublishModal = (campaign: CampaignList) => {
  publishTarget.value = campaign
  publishStartNow.value = !campaign.start_at
  publishError.value = ''
  showPublishModal.value = true
}

const runPublish = async () => {
  if (!publishTarget.value) return
  publishError.value = ''
  const result = await campaignStore.publishCampaign(publishTarget.value.id, {
    start_now: publishStartNow.value
  })
  if (result.success && result.result) {
    showPublishModal.value = false
    resultTitle.value = `Published — ${publishTarget.value.name}`
    resultSummary.value = summaryFromPublish(result.result)
    showResultModal.value = true
  } else {
    publishError.value = result.error || 'Failed to publish the campaign'
    formConflicts.value = result.conflicts ?? []
  }
}

const requestAction = (type: 'cancel' | 'clone' | 'refresh' | 'delete', campaign: CampaignList, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmAction.value = { type, campaign }
}

const runConfirm = async () => {
  if (!confirmAction.value || confirmRunning.value) return
  confirmRunning.value = true
  const { type, campaign } = confirmAction.value

  if (type === 'cancel') {
    const result = await campaignStore.cancelCampaign(campaign.id)
    confirmRunning.value = false
    confirmAction.value = null
    if (!result.success) actionError.value = result.error || 'Failed to cancel the campaign'
    return
  }

  if (type === 'clone') {
    const result = await campaignStore.cloneCampaign(campaign.id)
    confirmRunning.value = false
    confirmAction.value = null
    if (!result.success) actionError.value = result.error || 'Failed to clone the campaign'
    return
  }

  if (type === 'delete') {
    const result = await campaignStore.removeCampaign(campaign.id)
    confirmRunning.value = false
    confirmAction.value = null
    if (!result.success) actionError.value = result.error || 'Failed to delete the campaign'
    return
  }

  const result = await campaignStore.refreshProducts(campaign.id)
  confirmRunning.value = false
  confirmAction.value = null
  if (result.success && result.result) {
    resultTitle.value = `Products refreshed — ${campaign.name}`
    resultSummary.value = summaryFromPublish(result.result)
    showResultModal.value = true
  } else {
    actionError.value = result.error || 'Failed to refresh the campaign products'
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Campaigns</h1>
        <p class="text-gray-500 mt-1">Run sales campaigns and merchandise the storefront</p>
      </div>
      <button
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreateModal"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Campaign
      </button>
    </div>

    <div v-if="campaignStore.error || actionError" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ actionError || campaignStore.error }}
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search by name or slug..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Phase</label>
          <select
            v-model="phaseFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in CAMPAIGN_PHASES" :key="option.value" :value="option.value">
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
      @row-click="handleRowClick"
    >
      <template #name="{ row }">
        <div>
          <p class="font-medium text-gray-900">{{ row.name }}</p>
          <p class="text-xs text-gray-500">/campaign/{{ row.slug }}</p>
        </div>
      </template>
      <template #rule="{ row }">
        {{ formatRule(row) }}
      </template>
      <template #window="{ row }">
        <div class="text-xs">
          <p>{{ formatDateTime(row.start_at) }}</p>
          <p class="text-gray-500">to {{ formatDateTime(row.end_at) }}</p>
        </div>
      </template>
      <template #products="{ row }">
        <div>
          <p class="font-medium">{{ row.product_count }}</p>
          <p class="text-xs text-gray-500">{{ row.discounted_count }} discounted</p>
        </div>
      </template>
      <template #phase="{ row }">
        <StatusBadge :status="phaseOf(row)" size="sm" />
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openPreview(row)"
          >
            Preview
          </button>
          <button
            v-if="canEdit(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEditModal(row)"
          >
            Edit
          </button>
          <button
            v-if="canPublish(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
            @click="openPublishModal(row)"
          >
            Publish
          </button>
          <button
            v-if="canRefresh(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-cyan-600 rounded hover:bg-cyan-700"
            @click="requestAction('refresh', row)"
          >
            Refresh
          </button>
          <button
            v-if="canCancel(row)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestAction('cancel', row)"
          >
            Cancel
          </button>
          <button
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="requestAction('clone', row)"
          >
            Clone
          </button>
          <button
            v-if="canDelete(row)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestAction('delete', row)"
          >
            Delete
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

    <CampaignFormModal
      :show="showFormModal"
      :campaign="selectedCampaign"
      :submitting="submitting"
      :error="formError"
      :conflicts="formConflicts"
      @close="showFormModal = false"
      @submit="handleFormSubmit"
    />

    <CampaignPreviewModal
      :show="showResultModal"
      :title="resultTitle"
      :summary="resultSummary"
      @close="showResultModal = false"
    />

    <FormModal
      :show="showPublishModal"
      title="Publish Campaign"
      @close="showPublishModal = false"
      @submit="runPublish"
    >
      <div class="space-y-4">
        <p class="text-sm text-gray-700">
          Publish "{{ publishTarget?.name }}"? Its products are re-resolved and its
          prices start applying for the campaign window.
        </p>
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="publishStartNow"
            type="checkbox"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          Start now instead of the scheduled start
        </label>
        <p
          v-if="publishTarget && !publishStartNow && !publishTarget.start_at"
          class="text-sm text-red-600"
        >
          This campaign has no start date — choose "Start now" or edit the campaign first.
        </p>
        <p v-if="publishError" class="text-sm text-red-600">{{ publishError }}</p>
        <ul v-if="formConflicts.length > 0" class="text-sm text-red-600 list-disc list-inside">
          <li v-for="conflict in formConflicts" :key="conflict.product_id">
            {{ conflict.product_name }} — already in "{{ conflict.campaign_name }}"
          </li>
        </ul>
      </div>

      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showPublishModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700"
        >
          Publish
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!confirmAction"
      :title="confirmCopy.title"
      :message="confirmCopy.message"
      :confirm-text="confirmCopy.confirmText"
      :variant="confirmCopy.variant"
      @confirm="runConfirm"
      @cancel="confirmAction = null"
    />
  </div>
</template>
