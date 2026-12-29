<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatCard from '@/components/admin/StatCard.vue'
import { useImageHealthStore, type ImageLibraryFilter } from '@/stores/admin/imageHealthStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

/**
 * Product-image health (issue #176): the `GET /product-images/summary/`
 * counters, the library rows behind them (`is_high_resolution` /
 * `is_ratio_mismatch` filters) and the resolution-recalculation run
 * (`POST /product-images/recalculate-resolution/` → 202 + `run_id`, polled
 * through `.../status/?run_id=`). Linked from the product-images gallery.
 */

const healthStore = useImageHealthStore()
// Permission seam (issue #170): the recalc run enforces change_productimage.
const { can } = useAdminPermissions()

// Library filter selects: '' = any, 'true'/'false' = the backend filter.
const highResolutionFilter = ref('')
const ratioMismatchFilter = ref('')

const toBoolean = (value: string): boolean | undefined =>
  value === '' ? undefined : value === 'true'

const buildFilter = (): ImageLibraryFilter => ({
  is_high_resolution: toBoolean(highResolutionFilter.value),
  is_ratio_mismatch: toBoolean(ratioMismatchFilter.value)
})

const fetchLibrary = (page = 1) => {
  void healthStore.fetchImages(page, buildFilter())
}

const clearFilters = () => {
  highResolutionFilter.value = ''
  ratioMismatchFilter.value = ''
  fetchLibrary(1)
}

const hasFilters = () => Boolean(highResolutionFilter.value || ratioMismatchFilter.value)

const summaryCards = computed(() => [
  { key: 'total-products', title: 'Products with images', value: healthStore.summary?.total_products ?? '—', color: 'primary' },
  { key: 'total-images', title: 'Product images', value: healthStore.summary?.total_product_images ?? '—', color: 'blue' },
  {
    key: 'high-resolution',
    title: 'High resolution',
    value: healthStore.summary?.high_resolution_images ?? '—',
    color: 'green'
  },
  {
    key: 'ratio-mismatch',
    title: 'Ratio mismatch',
    value: healthStore.summary?.ratio_mismatch_images ?? '—',
    color: 'yellow'
  }
])

const recalcProgress = computed(() => {
  const status = healthStore.recalcStatus
  if (!status) return null
  return `${status.processed} / ${status.total} processed · ${status.updated} updated · ${status.failed} failed`
})

const columns = [
  { key: 'image', label: 'Image', width: '80px' },
  { key: 'product', label: 'Product' },
  { key: 'dimensions', label: 'Dimensions', width: '140px' },
  { key: 'flags', label: 'Flags', width: '200px' },
  { key: 'display_order', label: 'Order', width: '70px' }
]

onMounted(() => {
  void healthStore.fetchSummary()
  void healthStore.fetchImages()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-start justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Image Health</h1>
        <p class="text-gray-500 mt-1">
          Product-image resolution and ratio health, with the recalculation maintenance run
        </p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.changeProductImage)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
        :disabled="healthStore.recalcBusy"
        @click="healthStore.recalculateResolutions()"
      >
        {{ healthStore.recalcBusy ? 'Queuing…' : 'Recalculate Resolutions' }}
      </button>
    </div>

    <div v-if="healthStore.error" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ healthStore.error }}
    </div>
    <div v-if="healthStore.recalcNotice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ healthStore.recalcNotice }}
    </div>

    <!-- Recalculation run status (202 + run_id) -->
    <div v-if="healthStore.runId" class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-sm font-semibold text-gray-900">Resolution recalculation run</h2>
          <p class="text-xs text-gray-500 mt-1">
            Run id <span class="font-mono">{{ healthStore.runId }}</span>
            <span v-if="healthStore.recalcStatus">
              · {{ healthStore.recalcStatus.completed ? 'completed' : 'running' }}
            </span>
            <span v-else>· queued (202)</span>
          </p>
        </div>
        <div class="flex items-center gap-3">
          <p v-if="recalcProgress" class="text-sm text-gray-700">{{ recalcProgress }}</p>
          <button
            class="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="healthStore.checkRecalcStatus(healthStore.runId as string)"
          >
            Refresh status
          </button>
        </div>
      </div>
      <div v-if="healthStore.recalcStatus && !healthStore.recalcStatus.completed" class="mt-3 h-2 rounded bg-gray-100 overflow-hidden">
        <div
          class="h-2 bg-primary-500 transition-all"
          :style="{
            width: `${healthStore.recalcStatus.total ? Math.min(100, Math.round((healthStore.recalcStatus.processed / healthStore.recalcStatus.total) * 100)) : 0}%`
          }"
        ></div>
      </div>
    </div>

    <!-- Summary counters -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        v-for="card in summaryCards"
        :key="card.key"
        :title="card.title"
        :value="card.value"
        :color="card.color"
      />
    </div>
    <p class="text-xs text-gray-500 -mt-2">
      Rules (backend): “high resolution” = either side above 500px; “ratio mismatch” = not square.
    </p>

    <!-- Library behind the counters -->
    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="w-52">
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">High resolution</label>
          <select
            v-model="highResolutionFilter"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @change="fetchLibrary(1)"
          >
            <option value="">Any</option>
            <option value="true">Only high resolution</option>
            <option value="false">Only small</option>
          </select>
        </div>
        <div class="w-52">
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Ratio</label>
          <select
            v-model="ratioMismatchFilter"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @change="fetchLibrary(1)"
          >
            <option value="">Any</option>
            <option value="true">Only mismatches</option>
            <option value="false">Only square</option>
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
          {{ healthStore.pagination.count }} images
        </div>
      </div>
    </div>

    <DataTable :columns="columns" :data="healthStore.images" :loading="healthStore.loading">
      <template #image="{ row }">
        <img
          v-if="row.image_small || row.image"
          :src="row.image_small || row.image"
          :alt="row.alt_text || 'Product image'"
          class="w-14 h-14 object-cover rounded border border-gray-200"
          loading="lazy"
        />
        <div v-else class="w-14 h-14 rounded bg-gray-100 border border-gray-200"></div>
      </template>
      <template #product="{ row }">
        <p class="font-medium text-gray-900">{{ row.product?.name ?? '—' }}</p>
        <p class="text-xs text-gray-500 truncate max-w-[260px]">{{ row.alt_text || 'No alt text' }}</p>
      </template>
      <template #dimensions="{ row }">
        <span class="text-sm text-gray-700">{{ row.width }} × {{ row.height }}</span>
      </template>
      <template #flags="{ row }">
        <div class="flex flex-wrap gap-1">
          <span
            v-if="row.width > 500 || row.height > 500"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-800"
          >
            High res
          </span>
          <span
            v-if="row.width !== row.height"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800"
          >
            Ratio mismatch
          </span>
          <span
            v-if="row.is_default"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-primary-100 text-primary-700"
          >
            Default
          </span>
        </div>
      </template>
      <template #display_order="{ value }">
        {{ value }}
      </template>
    </DataTable>

    <div v-if="healthStore.pagination.count > healthStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="healthStore.pagination.page <= 1"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="healthStore.fetchImages(healthStore.pagination.page - 1, healthStore.libraryFilter)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ healthStore.pagination.page }} of
        {{ Math.ceil(healthStore.pagination.count / healthStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="healthStore.pagination.page * healthStore.pagination.pageSize >= healthStore.pagination.count"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="healthStore.fetchImages(healthStore.pagination.page + 1, healthStore.libraryFilter)"
      >
        Next
      </button>
    </div>
  </div>
</template>
