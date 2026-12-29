<script setup lang="ts">
import { onMounted } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import { useAdminCmsRedirectStore } from '@/stores/admin/cmsRedirectStore'
import ErrorState from '@/components/common/ErrorState.vue'

/** Read-only redirect table — the CMS redirect API exposes no write routes. */
const redirectStore = useAdminCmsRedirectStore()

const columns = [
  { key: 'old_path', label: 'Old path', width: '260px' },
  { key: 'current_path', label: 'Current path', width: '260px' },
  { key: 'kind', label: 'Type', width: '150px' },
  { key: 'origin', label: 'Origin', width: '150px' },
  { key: 'created', label: 'Created', width: '170px' }
]

onMounted(() => {
  void redirectStore.fetchRedirects()
})

const formatDateTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '—'
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">CMS Redirects</h1>
      <p class="text-gray-500 mt-1">
        Redirects the CMS maintains when page paths move (read-only — created automatically by the CMS)
      </p>
    </div>

    <ErrorState
      v-if="redirectStore.error"
      :message="redirectStore.error"
      @retry="redirectStore.fetchRedirects()"
    />

    <DataTable :columns="columns" :data="redirectStore.redirects" :loading="redirectStore.loading">
      <template #old_path="{ row }">
        <code class="text-sm text-gray-900">{{ row.old_path }}</code>
      </template>
      <template #current_path="{ row }">
        <code v-if="row.current_path" class="text-sm text-gray-700">{{ row.current_path }}</code>
        <span v-else class="text-sm text-gray-400">—</span>
      </template>
      <template #kind="{ row }">
        <span class="text-sm text-gray-700">{{ row.is_permanent ? 'Permanent (301)' : 'Temporary (302)' }}</span>
      </template>
      <template #origin="{ row }">
        <span class="text-sm text-gray-700">{{ row.automatically_created ? 'Automatic' : 'Manual' }}</span>
      </template>
      <template #created="{ row }">
        <span class="text-sm text-gray-700">{{ formatDateTime(row.created_at) }}</span>
      </template>
    </DataTable>

    <div v-if="redirectStore.pagination.count > redirectStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!redirectStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="redirectStore.setPage(redirectStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ redirectStore.pagination.page }} of
        {{ Math.ceil(redirectStore.pagination.count / redirectStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!redirectStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="redirectStore.setPage(redirectStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>
  </div>
</template>
