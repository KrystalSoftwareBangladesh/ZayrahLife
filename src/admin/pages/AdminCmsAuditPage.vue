<script setup lang="ts">
import { onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormModal from '@/components/admin/FormModal.vue'
import { useCmsAuditStore, type CmsAuditFilters } from '@/stores/admin/auditLogStore'
import type { CmsAuditContentTypeKey, CmsAuditLogEntry } from '@/api/types'

/**
 * CMS audit-log viewer (issue #176) — "CMS Audit" tab of the CMS admin:
 * the merged activity feed behind `GET /api/v1/cms/audit-logs/` with the
 * server-side filters (date window, `action`, `content_type`) and
 * pagination. The actor filter narrows the loaded page client-side (the
 * endpoint exposes no actor parameter).
 */

const auditStore = useCmsAuditStore()

const filters = ref<CmsAuditFilters>({
  start_date: '',
  end_date: '',
  action: '',
  content_type: ''
})

const contentTypeOptions: Array<{ value: CmsAuditContentTypeKey | ''; label: string }> = [
  { value: '', label: 'All content types' },
  { value: 'cmspage', label: 'Pages' },
  { value: 'cmssection', label: 'Sections' },
  { value: 'cmsnavigationmenu', label: 'Navigation menus' },
  { value: 'cmsnavigationitem', label: 'Navigation items' },
  { value: 'image', label: 'Images' },
  { value: 'document', label: 'Documents' },
  { value: 'cmsmediaconfig', label: 'Media config' }
]

const hasFilters = () =>
  Boolean(
    filters.value.start_date ||
    filters.value.end_date ||
    filters.value.action.trim() ||
    filters.value.content_type ||
    auditStore.actorQuery
  )

const applyFilters = () => {
  void auditStore.applyFilters(filters.value)
}

const clearFilters = () => {
  filters.value = { start_date: '', end_date: '', action: '', content_type: '' }
  void auditStore.clearFilters()
}

// ── Entry detail (raw `data` payload) ──────────────────────────
const detailEntry = ref<CmsAuditLogEntry | null>(null)

const openDetail = (entry: CmsAuditLogEntry, _event?: Event) => {
  detailEntry.value = entry
}

const formatJson = (data: unknown): string => {
  try {
    return JSON.stringify(data ?? {}, null, 2)
  } catch {
    return String(data)
  }
}

const formatDateTime = (value: string): string => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

const columns = [
  { key: 'timestamp', label: 'When', width: '180px' },
  { key: 'actor', label: 'Actor', width: '150px' },
  { key: 'action', label: 'Action', width: '170px' },
  { key: 'model', label: 'Content', width: '190px' },
  { key: 'object', label: 'Object' },
  { key: 'actions', label: 'Details', width: '90px' }
]

onMounted(() => {
  void auditStore.fetchLogs()
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">CMS Audit Log</h1>
      <p class="text-gray-500 mt-1">
        Every logged CMS action — pages, sections, navigation and media — newest first
      </p>
    </div>

    <div v-if="auditStore.error" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ auditStore.error }}
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div>
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">From</label>
          <input
            v-model="filters.start_date"
            type="date"
            class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @change="applyFilters"
          />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">To</label>
          <input
            v-model="filters.end_date"
            type="date"
            class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @change="applyFilters"
          />
        </div>
        <div class="w-44">
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Action</label>
          <input
            v-model="filters.action"
            type="text"
            placeholder="e.g. wagtail.edit"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @change="applyFilters"
          />
        </div>
        <div class="w-52">
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Content type</label>
          <select
            v-model="filters.content_type"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @change="applyFilters"
          >
            <option v-for="option in contentTypeOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div class="w-44">
          <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Actor</label>
          <input
            v-model="auditStore.actorQuery"
            type="text"
            placeholder="Within loaded page…"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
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
          {{ auditStore.pagination.count }} entries
          <span v-if="auditStore.actorQuery" class="text-xs">(actor filter applies to the loaded page)</span>
        </div>
      </div>
    </div>

    <DataTable :columns="columns" :data="auditStore.visibleEntries" :loading="auditStore.loading">
      <template #timestamp="{ row }">
        <span class="text-sm text-gray-700">{{ formatDateTime(row.timestamp) }}</span>
      </template>
      <template #actor="{ row }">
        <span class="text-sm font-medium text-gray-900">{{ row.actor || '—' }}</span>
      </template>
      <template #action="{ row }">
        <span class="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700">{{ row.action }}</span>
      </template>
      <template #model="{ row }">
        <span class="font-mono text-xs text-gray-600">{{ row.model }}</span>
      </template>
      <template #object="{ row }">
        <p class="text-sm text-gray-900 truncate max-w-[320px]">{{ row.object || '—' }}</p>
      </template>
      <template #actions="{ row }">
        <div @click.stop>
          <button
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openDetail(row, $event)"
          >
            Data
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="auditStore.pagination.count > auditStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="auditStore.pagination.page <= 1 || auditStore.loading"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="auditStore.setPage(auditStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ auditStore.pagination.page }} of
        {{ Math.ceil(auditStore.pagination.count / auditStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="auditStore.pagination.page * auditStore.pagination.pageSize >= auditStore.pagination.count || auditStore.loading"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="auditStore.setPage(auditStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <FormModal
      :show="detailEntry !== null"
      title="Audit payload"
      size="lg"
      @close="detailEntry = null"
      @submit="detailEntry = null"
    >
      <div v-if="detailEntry" class="space-y-3">
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div><span class="text-gray-500">When:</span> {{ formatDateTime(detailEntry.timestamp) }}</div>
          <div><span class="text-gray-500">Actor:</span> {{ detailEntry.actor || '—' }}</div>
          <div><span class="text-gray-500">Action:</span> {{ detailEntry.action }}</div>
          <div><span class="text-gray-500">Content:</span> {{ detailEntry.model }}</div>
          <div><span class="text-gray-500">Object:</span> {{ detailEntry.object || '—' }}</div>
          <div><span class="text-gray-500">Object id:</span> {{ detailEntry.object_id ?? '—' }}</div>
        </div>
        <pre class="text-xs bg-gray-50 border border-gray-200 rounded-lg p-3 overflow-x-auto">{{ formatJson(detailEntry.data) }}</pre>
      </div>
      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="detailEntry = null"
        >
          Close
        </button>
      </template>
    </FormModal>
  </div>
</template>
