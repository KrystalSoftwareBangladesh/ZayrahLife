<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { OrderListFilters } from '@/stores/admin/orderStore'

/**
 * Shared orders filter bar (issue #152): date range, customer, channel and
 * status filters that round-trip to `GET /api/v1/sales/`, plus the
 * client-side CSV export of the current filtered view.
 */

type OrderFilterOption = { value: string | number; label: string }

const props = defineProps<{
  filters: OrderListFilters
  channelOptions: OrderFilterOption[]
  statusOptions: OrderFilterOption[]
  customerOptions: OrderFilterOption[]
  resultCount: number
  exportDisabled?: boolean
}>()

const emit = defineEmits<{
  (_e: 'update', _filters: OrderListFilters): void
  (_e: 'export'): void
}>()

const local = reactive<OrderListFilters>({
  search: '',
  status: '',
  channel: '',
  customer: null,
  start_date: '',
  end_date: ''
})

watch(
  () => props.filters,
  filters => {
    local.search = filters.search || ''
    local.status = filters.status || ''
    local.channel = filters.channel || ''
    local.customer = filters.customer ?? null
    local.start_date = filters.start_date || ''
    local.end_date = filters.end_date || ''
  },
  { immediate: true, deep: true }
)

function emitUpdate(): void {
  emit('update', {
    search: local.search?.trim() || undefined,
    status: local.status || undefined,
    channel: local.channel || undefined,
    customer: local.customer ?? undefined,
    start_date: local.start_date || undefined,
    end_date: local.end_date || undefined
  })
}

function clearFilters(): void {
  local.search = ''
  local.status = ''
  local.channel = ''
  local.customer = null
  local.start_date = ''
  local.end_date = ''
  emitUpdate()
}
</script>

<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
    <div class="flex flex-wrap items-end gap-3">
      <div class="flex-1 min-w-56">
        <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Search</label>
        <input
          v-model="local.search"
          type="text"
          placeholder="Order id / invoice / customer..."
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="emitUpdate"
        />
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-500 uppercase mb-1">From</label>
        <input
          v-model="local.start_date"
          type="date"
          class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="emitUpdate"
        />
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-500 uppercase mb-1">To</label>
        <input
          v-model="local.end_date"
          type="date"
          class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="emitUpdate"
        />
      </div>
      <div class="w-44">
        <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Customer</label>
        <select
          v-model="local.customer"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="emitUpdate"
        >
          <option :value="undefined">All Customers</option>
          <option v-for="option in customerOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>
      <div class="w-40">
        <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Channel</label>
        <select
          v-model="local.channel"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="emitUpdate"
        >
          <option value="">All Channels</option>
          <option v-for="option in channelOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>
      <div class="w-40">
        <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Status</label>
        <select
          v-model="local.status"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="emitUpdate"
        >
          <option value="">All Statuses</option>
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div class="flex items-center gap-2 ml-auto">
        <span class="text-sm text-gray-500">{{ resultCount }} orders</span>
        <button
          class="px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100"
          @click="clearFilters"
        >
          Clear
        </button>
        <button
          class="px-3 py-2 text-sm font-medium rounded-lg border border-primary-200 text-primary-700 hover:bg-primary-50 disabled:opacity-60"
          :disabled="exportDisabled"
          @click="emit('export')"
        >
          Export CSV
        </button>
      </div>
    </div>
  </div>
</template>
