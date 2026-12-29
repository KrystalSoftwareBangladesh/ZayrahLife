<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { computed, onMounted, ref, watch } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormInput from '@/components/admin/FormInput.vue'
import ScanDetailModal from './ScanDetailModal.vue'
import {
  CONTENT_SCAN_CONTENT_TYPE_OPTIONS,
  CONTENT_SCAN_STATUS_OPTIONS,
  CONTENT_SCAN_TYPE_OPTIONS,
  SCAN_FIELD_OPTIONS,
  formatDateTime,
  humanizeFieldName,
  scanStatusClasses
} from './ruleConfig'
import { CONTENT_SECURITY_PERMISSIONS } from './permissions'
import { useAdminContentSecurityScanStore } from '@/stores/admin/contentSecurityScanStore'
import { useAdminPermissions } from '@/composables/useAdminPermissions'
import type {
  ContentScanContentType,
  ContentScanListParams,
  ContentScanRunRequest,
  ContentScanStatus,
  ContentScanType
} from '@/api/types'

/**
 * Scans tab: run OBJECT / CONTENT_TYPE / ALL scans, see the run counters,
 * and triage the stored scan results (one row per scanned field).
 */
const scanStore = useAdminContentSecurityScanStore()
const { can } = useAdminPermissions()

// ── Run form ───────────────────────────────────────────────────
const scanType = ref<ContentScanType>('OBJECT')
const contentType = ref<ContentScanContentType>('PRODUCT')
const objectId = ref<string | number>('')
const fieldNames = ref<string[]>([])
const formError = ref('')
const runError = ref('')

const fieldOptions = computed(() => SCAN_FIELD_OPTIONS[contentType.value] ?? [])
const showFieldPicker = computed(() => scanType.value !== 'ALL')

watch(contentType, () => {
  fieldNames.value = []
})

const buildRunRequest = (): ContentScanRunRequest | null => {
  const request: ContentScanRunRequest = { scan_type: scanType.value }

  if (scanType.value === 'ALL') {
    return request
  }

  request.content_type = contentType.value

  if (scanType.value === 'OBJECT') {
    const id = Number(objectId.value)
    if (!Number.isInteger(id) || id < 1) {
      formError.value = 'A single-object scan needs the object ID.'
      return null
    }
    request.object_id = id
  }

  // Omitting `field_names` scans every scannable field.
  if (fieldNames.value.length > 0 && fieldNames.value.length < fieldOptions.value.length) {
    request.field_names = [...fieldNames.value]
  }

  return request
}

const runScan = async () => {
  formError.value = ''
  runError.value = ''
  const request = buildRunRequest()
  if (!request) return

  const result = await scanStore.runScan(request)
  if (!result.success) {
    runError.value = result.error || 'Failed to run the scan'
  }
}

// ── Scan list ──────────────────────────────────────────────────
const searchQuery = ref('')
const contentTypeFilter = ref<'' | ContentScanContentType>('')
const statusFilter = ref<'' | ContentScanStatus>('')
const searchTimeout = ref<number | null>(null)
const actionError = ref('')
const showDetail = ref(false)

const columns = [
  { key: 'id', label: '#', width: '60px' },
  { key: 'target', label: 'Target', width: '190px' },
  { key: 'field_name', label: 'Field', width: '150px' },
  { key: 'status', label: 'Status', width: '110px' },
  { key: 'risk_score', label: 'Risk', width: '70px' },
  { key: 'finding_count', label: 'Findings', width: '90px' },
  { key: 'scanned_at', label: 'Scanned At', width: '170px' },
  { key: 'actions', label: 'Actions', width: '110px' }
]

const applyFilters = () => {
  const params: ContentScanListParams = {
    search: searchQuery.value.trim() || undefined,
    content_type: contentTypeFilter.value || undefined,
    status: statusFilter.value || undefined,
    page: 1
  }
  void scanStore.fetchScans(params)
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

const openDetail = async (row: { id: number }, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  showDetail.value = true
  await scanStore.loadScan(row.id)
}

const handleRescan = async () => {
  if (!scanStore.currentScan) return
  const result = await scanStore.rescan(scanStore.currentScan.id)
  if (!result.success) {
    actionError.value = result.error || 'Failed to rescan'
  }
}

onMounted(() => {
  void scanStore.fetchScans()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Run a scan -->
    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-lg font-semibold text-gray-900">Run a Scan</h2>
          <p class="text-sm text-gray-500">
            Scan products or categories for policy-violating content.
          </p>
        </div>
        <button
          v-if="can(CONTENT_SECURITY_PERMISSIONS.runContentScan)"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
          :disabled="scanStore.runLoading"
          :class="scanStore.runLoading ? 'opacity-60 cursor-not-allowed' : ''"
          @click="runScan"
        >
          {{ scanStore.runLoading ? 'Scanning...' : 'Run Scan' }}
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Scan Type</label>
          <select
            v-model="scanType"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option v-for="option in CONTENT_SCAN_TYPE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div v-if="scanType !== 'ALL'">
          <label class="block text-sm font-medium text-gray-700 mb-1">Content Type</label>
          <select
            v-model="contentType"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option v-for="option in CONTENT_SCAN_CONTENT_TYPE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div v-if="scanType === 'OBJECT'">
          <FormInput
            v-model="objectId"
            label="Object ID"
            type="number"
            min="1"
            placeholder="e.g. 42"
          />
        </div>
      </div>

      <div v-if="showFieldPicker">
        <p class="text-sm font-medium text-gray-700 mb-1">Fields</p>
        <div class="flex flex-wrap gap-4">
          <label v-for="field in fieldOptions" :key="field" class="flex items-center gap-2 text-sm text-gray-700">
            <input v-model="fieldNames" type="checkbox" :value="field" class="rounded border-gray-300" />
            {{ humanizeFieldName(field) }}
          </label>
        </div>
        <p class="text-xs text-gray-500 mt-1">None selected scans every field above.</p>
      </div>

      <p v-if="scanType === 'ALL'" class="text-xs text-gray-500">
        An all-content scan covers every supported content type. Large catalogues belong to the
        <code class="font-mono">scan_content</code> backend command instead.
      </p>

      <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
      <p v-else-if="runError" class="text-sm text-red-600">{{ runError }}</p>

      <div v-if="scanStore.runResult" class="p-4 bg-gray-50 rounded-lg">
        <p class="text-sm font-semibold text-gray-900 mb-2">Last run</p>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p class="text-xs text-gray-500">Scanned Objects</p>
            <p class="font-medium text-gray-900">{{ scanStore.runResult.scanned_objects }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500">Scanned Fields</p>
            <p class="font-medium text-gray-900">{{ scanStore.runResult.scanned_fields }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500">Flagged Fields</p>
            <p class="font-medium text-gray-900">{{ scanStore.runResult.flagged_fields }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500">Total Findings</p>
            <p class="font-medium text-gray-900">{{ scanStore.runResult.total_findings }}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 mt-3">
          <span
            v-for="(count, status) in scanStore.runResult.status_counts"
            :key="status"
            class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full"
            :class="scanStatusClasses(status)"
          >
            {{ String(status).replace(/_/g, ' ') }}: {{ count }}
          </span>
        </div>
        <p v-if="scanStore.runResult.scans.length === 0" class="text-xs text-gray-500 mt-2">
          Bulk runs report counters only — the scan rows are in the list below.
        </p>
      </div>
    </div>

    <!-- Stored scan results -->
    <ErrorState
      v-if="scanStore.error"
      :message="scanStore.error"
      @retry="scanStore.fetchScans()"
    />
    <ErrorState
      v-if="actionError"
      :message="actionError"
      :retryable="false"
    />

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search fields..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Content Type</label>
          <select
            v-model="contentTypeFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in CONTENT_SCAN_CONTENT_TYPE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            v-model="statusFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in CONTENT_SCAN_STATUS_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div class="text-sm text-gray-500 ml-auto">
          {{ scanStore.pagination.count }} scans
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="scanStore.scans"
      :loading="scanStore.loading"
      @row-click="openDetail($event)"
    >
      <template #target="{ row }">
        <div>
          <p class="font-medium text-gray-900">{{ row.content_type }} #{{ row.object_id }}</p>
        </div>
      </template>
      <template #field_name="{ value }">
        <span class="text-sm">{{ humanizeFieldName(value) }}</span>
      </template>
      <template #status="{ value }">
        <span class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full" :class="scanStatusClasses(value)">
          {{ String(value).replace(/_/g, ' ') }}
        </span>
      </template>
      <template #risk_score="{ value }">
        <span class="text-sm font-medium text-gray-900">{{ value }}</span>
      </template>
      <template #finding_count="{ value }">
        <span class="text-sm">{{ value }}</span>
      </template>
      <template #scanned_at="{ value }">
        <span class="text-sm text-gray-500">{{ formatDateTime(value) }}</span>
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openDetail(row)"
          >
            View
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="scanStore.pagination.count > scanStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!scanStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="scanStore.setPage(scanStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ scanStore.pagination.page }}
        of {{ Math.ceil(scanStore.pagination.count / scanStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!scanStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="scanStore.setPage(scanStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <ScanDetailModal
      :show="showDetail"
      :scan="scanStore.currentScan"
      :loading="scanStore.detailLoading"
      :error="scanStore.detailError"
      @close="showDetail = false"
      @rescan="handleRescan"
    />
  </div>
</template>
