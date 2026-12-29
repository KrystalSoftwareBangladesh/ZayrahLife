<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FindingReviewModal from './FindingReviewModal.vue'
import {
  CONTENT_DETECTOR_OPTIONS,
  CONTENT_SCAN_CONTENT_TYPE_OPTIONS,
  FINDING_REVIEW_STATUS_OPTIONS,
  RULE_CATEGORY_OPTIONS,
  RULE_SEVERITY_OPTIONS,
  detectorLabel,
  formatCategory,
  formatSeverity,
  humanizeFieldName,
  severityClasses
} from './ruleConfig'
import {
  useAdminContentSecurityFindingStore
} from '@/stores/admin/contentSecurityFindingStore'
import type {
  ContentFindingReviewStatus,
  ContentScanContentType,
  ContentScanDetector,
  ContentScanFindingListParams,
  ContentSecurityRuleCategory,
  ContentSecurityRuleSeverity
} from '@/api/types'

/**
 * Findings tab: everything the scanner flagged, filtered by detector,
 * category, severity and review status, with the review workflow
 * (PENDING -> FALSE_POSITIVE | CONFIRMED -> RESOLVED) recorded per finding.
 */
const findingStore = useAdminContentSecurityFindingStore()

const searchQuery = ref('')
const reviewStatusFilter = ref<'' | ContentFindingReviewStatus>('')
const detectorFilter = ref<'' | ContentScanDetector>('')
const categoryFilter = ref<'' | ContentSecurityRuleCategory>('')
const severityFilter = ref<'' | ContentSecurityRuleSeverity>('')
const contentTypeFilter = ref<'' | ContentScanContentType>('')
const searchTimeout = ref<number | null>(null)

const showDetail = ref(false)
const busy = ref(false)

const columns = [
  { key: 'id', label: '#', width: '60px' },
  { key: 'target', label: 'Target', width: '170px' },
  { key: 'field_name', label: 'Field', width: '130px' },
  { key: 'detector', label: 'Detector', width: '150px' },
  { key: 'category', label: 'Category', width: '110px' },
  { key: 'severity', label: 'Severity', width: '100px' },
  { key: 'rule_value', label: 'Rule' },
  { key: 'matched_value', label: 'Matched' },
  { key: 'review_status', label: 'Review', width: '120px' },
  { key: 'actions', label: 'Actions', width: '100px' }
]

const applyFilters = () => {
  const params: ContentScanFindingListParams = {
    search: searchQuery.value.trim() || undefined,
    review_status: reviewStatusFilter.value || undefined,
    detector: detectorFilter.value || undefined,
    category: categoryFilter.value || undefined,
    severity: severityFilter.value || undefined,
    content_type: contentTypeFilter.value || undefined,
    page: 1
  }
  void findingStore.fetchFindings(params)
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

const openDetail = async (row: { id: number }, event?: Event) => {
  event?.stopPropagation()
  showDetail.value = true
  await findingStore.loadFinding(row.id)
}

/** One review decision from the modal; the store guards the workflow. */
const decide = async (action: 'FALSE_POSITIVE' | 'CONFIRMED' | 'RESOLVED', note: string) => {
  const finding = findingStore.currentFinding
  if (!finding) return

  busy.value = true
  if (action === 'RESOLVED') {
    await findingStore.resolveFinding(finding.id, note)
  } else {
    await findingStore.reviewFinding(finding.id, action, note)
  }
  busy.value = false
}

onMounted(() => {
  void findingStore.fetchFindings()
})
</script>

<template>
  <div class="space-y-4">
    <ErrorState
      v-if="findingStore.error"
      :message="findingStore.error"
      @retry="findingStore.fetchFindings()"
    />

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search matched values and messages..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Review</label>
          <select
            v-model="reviewStatusFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in FINDING_REVIEW_STATUS_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Detector</label>
          <select
            v-model="detectorFilter"
            class="w-48 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in CONTENT_DETECTOR_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            v-model="categoryFilter"
            class="w-36 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in RULE_CATEGORY_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Severity</label>
          <select
            v-model="severityFilter"
            class="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in RULE_SEVERITY_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Content</label>
          <select
            v-model="contentTypeFilter"
            class="w-36 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in CONTENT_SCAN_CONTENT_TYPE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div class="text-sm text-gray-500 ml-auto">
          {{ findingStore.pagination.count }} findings
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="findingStore.findings"
      :loading="findingStore.loading"
      @row-click="openDetail($event)"
    >
      <template #target="{ row }">
        <div>
          <p class="font-medium text-gray-900">{{ row.content_type }} #{{ row.object_id }}</p>
          <p class="text-xs text-gray-500">{{ humanizeFieldName(row.field_name) }}</p>
        </div>
      </template>
      <template #detector="{ value }">
        <span class="text-sm">{{ detectorLabel(value) }}</span>
      </template>
      <template #category="{ value }">
        <span class="text-sm">{{ formatCategory(value) }}</span>
      </template>
      <template #severity="{ value }">
        <span class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full" :class="severityClasses(value)">
          {{ formatSeverity(value) }}
        </span>
      </template>
      <template #rule_value="{ value }">
        <span class="text-xs font-mono text-gray-600">{{ value || '-' }}</span>
      </template>
      <template #matched_value="{ value }">
        <span class="text-xs font-mono text-gray-600">{{ value || '-' }}</span>
      </template>
      <template #review_status="{ value }">
        <StatusBadge :status="value" size="sm" />
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openDetail(row)"
          >
            Review
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="findingStore.pagination.count > findingStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!findingStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="findingStore.setPage(findingStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ findingStore.pagination.page }}
        of {{ Math.ceil(findingStore.pagination.count / findingStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!findingStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="findingStore.setPage(findingStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <FindingReviewModal
      :show="showDetail"
      :finding="findingStore.currentFinding"
      :loading="findingStore.detailLoading"
      :error="findingStore.detailError"
      :action-error="findingStore.error"
      :busy="busy"
      @close="showDetail = false"
      @decide="decide"
    />
  </div>
</template>
