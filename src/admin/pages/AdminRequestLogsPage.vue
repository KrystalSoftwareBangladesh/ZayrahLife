<script setup lang="ts">
import { formatDateTime as formatDateTimeValue } from '@/utils/format'
import { computed, onMounted, ref, watch } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import {
  useAdminRequestLogStore,
  useAdminInventoryMovementStore
} from '@/stores/admin/systemStore'
import { useInventoryAdjustmentStore } from '@/stores/admin/inventoryAdjustmentStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { InventoryMovementType, RequestLog } from '@/api/types'

type TabKey = 'logs' | 'movements'

const logStore = useAdminRequestLogStore()
const movementStore = useAdminInventoryMovementStore()
const adjustmentStore = useInventoryAdjustmentStore()
// Permission seam: posting a movement needs `add_inventorymovement`.
const { can } = useAdminPermissions()
const ADD_MOVEMENT_PERMISSION = ADMIN_PERMISSIONS.addInventoryMovement

const activeTab = ref<TabKey>('logs')

const searchQuery = ref('')
const methodFilter = ref('')
const statusFilter = ref<'' | '2' | '3' | '4' | '5'>('')
const errorFilter = ref<'' | 'true' | 'false'>('')
const dateFilter = ref('')
const searchTimeout = ref<number | null>(null)

const movementTypeFilter = ref('')
const movementProductFilter = ref('')

const showDetailModal = ref(false)

// ── Stock adjustments (issue #133) ──────────────────────────────
const showAdjustModal = ref(false)
const confirmAdjust = ref(false)
const adjustVariantId = ref<'' | number>('')
const adjustQuantity = ref('')
const adjustReferenceId = ref('')
const adjustError = ref('')
const adjustNotice = ref('')
const variantSearchQuery = ref('')
const variantSearchTimeout = ref<number | null>(null)

const variantOptions = computed(() => adjustmentStore.variantOptions)

const openAdjustModal = () => {
  adjustVariantId.value = ''
  adjustQuantity.value = ''
  adjustReferenceId.value = ''
  adjustError.value = ''
  variantSearchQuery.value = ''
  showAdjustModal.value = true
  if (adjustmentStore.variantOptions.length === 0) void adjustmentStore.fetchVariantOptions()
}

const handleVariantSearch = () => {
  if (variantSearchTimeout.value) clearTimeout(variantSearchTimeout.value)
  variantSearchTimeout.value = window.setTimeout(() => {
    void adjustmentStore.fetchVariantOptions(variantSearchQuery.value.trim() || undefined)
  }, 400)
}

const closeAdjustModal = () => {
  showAdjustModal.value = false
  adjustError.value = ''
  adjustmentStore.clearError()
}

const selectedVariantLabel = computed(() => {
  const option = adjustmentStore.variantOptions.find(item => Number(item.value) === Number(adjustVariantId.value))
  return option?.label ?? 'the selected variant'
})

const submitAdjust = () => {
  const quantity = Number(adjustQuantity.value)
  if (adjustVariantId.value === '') {
    adjustError.value = 'Choose a product variant to adjust.'
    return
  }
  if (adjustQuantity.value.trim() === '' || !Number.isInteger(quantity) || quantity === 0) {
    adjustError.value = 'The adjustment quantity must be a non-zero whole number (negative reduces stock).'
    return
  }
  adjustError.value = ''
  confirmAdjust.value = true
}

const runAdjust = async () => {
  if (adjustmentStore.submitting) return
  confirmAdjust.value = false

  const result = await adjustmentStore.adjustStock({
    variantId: Number(adjustVariantId.value),
    quantity: Number(adjustQuantity.value),
    referenceId: adjustReferenceId.value.trim() ? Number(adjustReferenceId.value) : null
  })

  if (result.success) {
    const quantity = Number(adjustQuantity.value)
    adjustNotice.value = `Stock adjusted by ${quantity > 0 ? '+' : ''}${quantity} for ${selectedVariantLabel.value} (movement #${result.movement.id}).`
    closeAdjustModal()
    // Newest first: show the fresh movement on page 1, keeping filters.
    void movementStore.fetchMovements({ page: 1 })
  } else {
    adjustError.value = result.error
  }
}

const methodOptions = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const movementTypeOptions = [
  { value: 'PURCHASE', label: 'Purchase' },
  { value: 'SALE', label: 'Sale' },
  { value: 'REFUND', label: 'Refund' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
  { value: 'OPENING', label: 'Opening balance' }
]

const logColumns = [
  { key: 'created_at', label: 'Time', width: '150px' },
  { key: 'request_method', label: 'Method', width: '80px' },
  { key: 'request_path', label: 'Path' },
  { key: 'status_code', label: 'Status', width: '90px' },
  { key: 'duration_ms', label: 'Duration', width: '100px' },
  { key: 'user', label: 'User', width: '150px' },
  { key: 'client_type', label: 'Client', width: '100px' },
  { key: 'actions', label: '', width: '80px' }
]

const movementColumns = [
  { key: 'created_at', label: 'Time', width: '150px' },
  { key: 'product_variant', label: 'Variant' },
  { key: 'movement_type', label: 'Type', width: '120px' },
  { key: 'quantity', label: 'Quantity', width: '100px' },
  { key: 'reference', label: 'Reference', width: '150px' },
  { key: 'created_by', label: 'By', width: '150px' }
]

const statusClasses = (code: number): string => {
  if (code >= 500) return 'bg-red-100 text-red-700'
  if (code >= 400) return 'bg-orange-100 text-orange-700'
  if (code >= 300) return 'bg-blue-100 text-blue-700'
  return 'bg-green-100 text-green-700'
}

const formatDate = (value?: string | null) => formatDateTimeValue(value, { fallback: '-' })

const detailPayloadMissing = computed(() => {
  const detail = logStore.detail
  if (!detail) return false
  return detail.request_body === undefined && detail.response_body === undefined
})

const loadLogs = () => {
  const statusRange: { status_code_min?: number; status_code_max?: number } = {}
  if (statusFilter.value) {
    const base = Number(statusFilter.value) * 100
    statusRange.status_code_min = base
    statusRange.status_code_max = base + 99
  }

  void logStore.fetchLogs({
    search: searchQuery.value.trim() || undefined,
    request_method: methodFilter.value || undefined,
    has_error: errorFilter.value === '' ? undefined : errorFilter.value === 'true',
    created_date: dateFilter.value || undefined,
    ...statusRange,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(loadLogs, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasLogFilters = () =>
  Boolean(searchQuery.value || methodFilter.value || statusFilter.value || errorFilter.value || dateFilter.value)

const clearLogFilters = () => {
  searchQuery.value = ''
  methodFilter.value = ''
  statusFilter.value = ''
  errorFilter.value = ''
  dateFilter.value = ''
  loadLogs()
}

const loadMovements = () => {
  void movementStore.fetchMovements({
    movement_type: movementTypeFilter.value ? (movementTypeFilter.value as InventoryMovementType) : undefined,
    product: movementProductFilter.value ? Number(movementProductFilter.value) : undefined,
    page: 1
  })
}

const handleMovementSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(loadMovements, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasMovementFilters = () => Boolean(movementTypeFilter.value || movementProductFilter.value.trim())

const clearMovementFilters = () => {
  movementTypeFilter.value = ''
  movementProductFilter.value = ''
  loadMovements()
}

watch(activeTab, tab => {
  if (tab === 'logs' && logStore.logs.length === 0) loadLogs()
  if (tab === 'movements' && movementStore.movements.length === 0) loadMovements()
})

onMounted(() => {
  loadLogs()
})

const openDetail = (log: RequestLog) => {
  showDetailModal.value = true
  void logStore.fetchDetail(log.id)
}

const closeDetail = () => {
  showDetailModal.value = false
  logStore.clearDetail()
}

const jsonPreview = (value: unknown): string => {
  if (value === undefined) return '—'
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">System Tools</h1>
      <p class="text-gray-500 mt-1">
        Request log viewer, inventory movement history and manual stock adjustments
      </p>
    </div>

    <div class="border-b border-gray-200">
      <nav class="flex gap-6">
        <button
          class="pb-3 text-sm font-medium border-b-2 transition-colors"
          :class="activeTab === 'logs'
            ? 'border-primary-600 text-primary-700'
            : 'border-transparent text-gray-500 hover:text-gray-700'"
          @click="activeTab = 'logs'"
        >
          Request Logs
        </button>
        <button
          class="pb-3 text-sm font-medium border-b-2 transition-colors"
          :class="activeTab === 'movements'
            ? 'border-primary-600 text-primary-700'
            : 'border-transparent text-gray-500 hover:text-gray-700'"
          @click="activeTab = 'movements'"
        >
          Inventory Movements
        </button>
      </nav>
    </div>

    <!-- Request logs -->
    <template v-if="activeTab === 'logs'">
      <div v-if="logStore.error" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
        {{ logStore.error }}
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div class="flex flex-wrap items-end gap-4">
          <div class="flex-1 min-w-[200px] max-w-md">
            <FormInput
              v-model="searchQuery"
              placeholder="Search request id, path, route, error..."
              @input="handleSearch"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Method</label>
            <select
              v-model="methodFilter"
              class="w-28 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="loadLogs"
            >
              <option value="">All</option>
              <option v-for="method in methodOptions" :key="method" :value="method">{{ method }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              v-model="statusFilter"
              class="w-28 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="loadLogs"
            >
              <option value="">All</option>
              <option value="2">2xx</option>
              <option value="3">3xx</option>
              <option value="4">4xx</option>
              <option value="5">5xx</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Outcome</label>
            <select
              v-model="errorFilter"
              class="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="loadLogs"
            >
              <option value="">All</option>
              <option value="true">Errors only</option>
              <option value="false">Clean only</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              v-model="dateFilter"
              type="date"
              class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="loadLogs"
            />
          </div>
          <button
            v-if="hasLogFilters()"
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            @click="clearLogFilters"
          >
            Clear
          </button>
          <div class="text-sm text-gray-500 ml-auto">
            {{ logStore.pagination.count }} requests
          </div>
        </div>
      </div>

      <DataTable
        :columns="logColumns"
        :data="logStore.logs"
        :loading="logStore.loading"
        @row-click="openDetail"
      >
        <template #created_at="{ row }">
          <span class="text-xs text-gray-500">{{ formatDate(row.created_at) }}</span>
        </template>
        <template #request_method="{ row }">
          <span class="font-medium">{{ row.request_method }}</span>
        </template>
        <template #request_path="{ row }">
          <div class="max-w-md">
            <p class="font-mono text-xs text-gray-900 truncate">{{ row.request_path }}</p>
            <p v-if="row.route_pattern" class="font-mono text-xs text-gray-400 truncate">{{ row.route_pattern }}</p>
          </div>
        </template>
        <template #status_code="{ row }">
          <span class="px-2 py-0.5 text-xs font-medium rounded-full" :class="statusClasses(row.status_code)">
            {{ row.status_code }}
          </span>
        </template>
        <template #duration_ms="{ row }">
          <span :class="row.duration_ms > 1000 ? 'text-orange-600 font-medium' : 'text-gray-500'">
            {{ row.duration_ms }} ms
          </span>
        </template>
        <template #user="{ row }">
          <div>
            <p class="text-sm">{{ row.user?.full_name || (row.is_authenticated ? 'Signed-in user' : 'Anonymous') }}</p>
            <p v-if="row.user?.email" class="text-xs text-gray-400">{{ row.user.email }}</p>
          </div>
        </template>
        <template #client_type="{ row }">
          <span class="text-xs text-gray-500">{{ row.client_type }}</span>
        </template>
        <template #actions>
          <span class="text-xs text-primary-600">View</span>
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
    </template>

    <!-- Inventory movements -->
    <template v-else>
      <div v-if="adjustNotice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
        {{ adjustNotice }}
      </div>
      <div v-if="movementStore.error" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
        {{ movementStore.error }}
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div class="flex flex-wrap items-end gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Movement type</label>
            <select
              v-model="movementTypeFilter"
              class="w-44 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="loadMovements"
            >
              <option value="">All</option>
              <option v-for="option in movementTypeOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
          <div class="w-40">
            <FormInput
              v-model="movementProductFilter"
              type="number"
              placeholder="Product id"
              @input="handleMovementSearch"
            />
          </div>
          <button
            v-if="hasMovementFilters()"
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            @click="clearMovementFilters"
          >
            Clear
          </button>
          <div class="text-sm text-gray-500 ml-auto">
            {{ movementStore.pagination.count }} movements
          </div>
          <button
            v-if="can(ADD_MOVEMENT_PERMISSION)"
            class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
            @click="openAdjustModal"
          >
            Adjust Stock
          </button>
        </div>
        <p class="text-xs text-gray-400 mt-2">
          The audit trail of every stock change: purchases, sales, refunds, adjustments and opening
          balances. Manual corrections post an ADJUSTMENT movement — stock is the sum of movements,
          so it updates at once.
        </p>
      </div>

      <DataTable
        :columns="movementColumns"
        :data="movementStore.movements"
        :loading="movementStore.loading"
      >
        <template #created_at="{ row }">
          <span class="text-xs text-gray-500">{{ formatDate(row.created_at) }}</span>
        </template>
        <template #product_variant="{ row }">
          <span class="font-mono text-xs">{{ row.product_variant || '—' }}</span>
        </template>
        <template #movement_type="{ row }">
          <span
            class="px-2 py-0.5 text-xs font-medium rounded-full"
            :class="row.quantity >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'"
          >
            {{ row.movement_type }}
          </span>
        </template>
        <template #quantity="{ row }">
          <span class="font-medium" :class="row.quantity >= 0 ? 'text-green-700' : 'text-red-700'">
            {{ row.quantity > 0 ? `+${row.quantity}` : row.quantity }}
          </span>
        </template>
        <template #reference="{ row }">
          <span class="text-xs text-gray-500">
            {{ row.reference_type ? `${row.reference_type}${row.reference_id ? ` #${row.reference_id}` : ''}` : '—' }}
          </span>
        </template>
        <template #created_by="{ row }">
          <span class="text-xs text-gray-500">{{ row.created_by || '—' }}</span>
        </template>
      </DataTable>

      <div v-if="movementStore.pagination.count > movementStore.pagination.pageSize" class="flex justify-center gap-2">
        <button
          :disabled="!movementStore.pagination.hasPrevious"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="movementStore.setPage(movementStore.pagination.page - 1)"
        >
          Previous
        </button>
        <span class="px-3 py-1">
          Page {{ movementStore.pagination.page }} of {{ Math.ceil(movementStore.pagination.count / movementStore.pagination.pageSize) }}
        </span>
        <button
          :disabled="!movementStore.pagination.hasNext"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="movementStore.setPage(movementStore.pagination.page + 1)"
        >
          Next
        </button>
      </div>
    </template>

    <FormModal
      :show="showDetailModal"
      title="Request Log Detail"
      size="lg"
      @close="closeDetail"
    >
      <div v-if="logStore.detailLoading" class="text-sm text-gray-500">Loading…</div>
      <div v-else-if="logStore.detailError" class="text-sm text-red-600">{{ logStore.detailError }}</div>
      <div v-else-if="logStore.detail" class="space-y-4 text-sm">
        <div class="grid grid-cols-2 gap-4">
          <div>
            <p class="text-gray-500">Request</p>
            <p class="font-mono">{{ logStore.detail.request_method }} {{ logStore.detail.request_path }}</p>
          </div>
          <div>
            <p class="text-gray-500">Route</p>
            <p class="font-mono">{{ logStore.detail.route_pattern || '—' }}</p>
          </div>
          <div>
            <p class="text-gray-500">Status</p>
            <span class="px-2 py-0.5 text-xs font-medium rounded-full" :class="statusClasses(logStore.detail.status_code)">
              {{ logStore.detail.status_code }}
            </span>
            <span class="ml-2 text-gray-500">{{ logStore.detail.outcome }}</span>
          </div>
          <div>
            <p class="text-gray-500">Duration</p>
            <p>{{ logStore.detail.duration_ms }} ms</p>
          </div>
          <div>
            <p class="text-gray-500">User</p>
            <p>
              {{ logStore.detail.user?.full_name || (logStore.detail.is_authenticated ? 'Signed-in user' : 'Anonymous') }}
              <span v-if="logStore.detail.user?.email" class="text-gray-400">· {{ logStore.detail.user.email }}</span>
            </p>
          </div>
          <div>
            <p class="text-gray-500">IP</p>
            <p class="font-mono">{{ logStore.detail.ip_address || '—' }}</p>
          </div>
          <div>
            <p class="text-gray-500">Client</p>
            <p>{{ logStore.detail.client_type }} · {{ logStore.detail.device_type }}</p>
          </div>
          <div>
            <p class="text-gray-500">Timing</p>
            <p>{{ formatDate(logStore.detail.started_at) }} → {{ formatDate(logStore.detail.completed_at) }}</p>
          </div>
        </div>

        <div v-if="logStore.detail.query_string">
          <p class="text-gray-500">Query</p>
          <p class="font-mono text-xs break-all">{{ logStore.detail.query_string }}</p>
        </div>

        <div v-if="!logStore.detail.is_success">
          <p class="text-gray-500">Error</p>
          <p class="text-red-600">{{ logStore.detail.error_message || logStore.detail.exception_type || '—' }}</p>
        </div>

        <div>
          <p class="text-gray-500">Request body</p>
          <pre
            v-if="logStore.detail.request_body !== undefined"
            class="mt-1 p-2 bg-gray-50 border border-gray-200 rounded text-xs overflow-x-auto"
          >{{ jsonPreview(logStore.detail.request_body) }}</pre>
          <p v-else class="text-xs text-gray-400 mt-1">
            Payload withheld — the request body needs the request-log payload permission.
          </p>
        </div>

        <div>
          <p class="text-gray-500">Response body</p>
          <pre
            v-if="logStore.detail.response_body !== undefined"
            class="mt-1 p-2 bg-gray-50 border border-gray-200 rounded text-xs overflow-x-auto"
          >{{ jsonPreview(logStore.detail.response_body) }}</pre>
          <p v-else class="text-xs text-gray-400 mt-1">
            Payload withheld — the response body needs the request-log payload permission.
          </p>
        </div>

        <p v-if="detailPayloadMissing" class="text-xs text-gray-400">
          Technical fields (route, timing, status, client) are always shown; payload and
          traceback fields are omitted by the API without their permissions.
        </p>
      </div>

      <template #actions>
        <button
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="closeDetail"
        >
          Close
        </button>
      </template>
    </FormModal>

    <!-- Stock adjustment (issue #133): posts one ADJUSTMENT movement -->
    <FormModal
      :show="showAdjustModal"
      title="Adjust Stock"
      size="lg"
      @close="closeAdjustModal"
      @submit="submitAdjust"
    >
      <div class="space-y-4">
        <p class="text-xs text-gray-400">
          A correction posts one ADJUSTMENT movement (reference type MANUAL). Stock is the sum of
          movements, so it changes immediately and stays in the audit trail below.
        </p>

        <FormInput
          v-model="variantSearchQuery"
          placeholder="Search SKU, color, size or product..."
          @input="handleVariantSearch"
        />

        <FormSelect
          v-model="adjustVariantId"
          label="Product variant"
          :options="variantOptions"
          placeholder="Select a variant"
          :disabled="adjustmentStore.variantsLoading"
        />

        <FormInput
          v-model="adjustQuantity"
          type="number"
          label="Quantity change"
          placeholder="e.g. -5 or 12"
        />
        <p class="text-xs text-gray-400 -mt-2">
          Signed: positive adds stock, negative removes it. Must be a whole number.
        </p>

        <FormInput
          v-model="adjustReferenceId"
          type="number"
          label="Reference id (optional)"
          placeholder="Document or count-sheet id"
        />

        <p v-if="adjustError" class="text-sm text-red-600">{{ adjustError }}</p>
      </div>

      <template #actions>
        <button
          type="submit"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
          :disabled="adjustmentStore.submitting"
        >
          Review Adjustment
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="confirmAdjust"
      title="Post Stock Adjustment"
      :message="`Post an ADJUSTMENT movement of ${adjustQuantity} for ${selectedVariantLabel}? Stock updates immediately and the movement cannot be edited afterwards.`"
      confirm-text="Post Adjustment"
      variant="warning"
      @confirm="runAdjust"
      @cancel="confirmAdjust = false"
    />
  </div>
</template>
