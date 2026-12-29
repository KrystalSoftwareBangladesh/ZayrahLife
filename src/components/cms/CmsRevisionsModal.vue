<script setup lang="ts">
import FormModal from '@/components/admin/FormModal.vue'
import type { CmsPageRevision } from '@/api/types'

/** Revision history with rollback (`POST .../rollback/` + `{ revision_id }`). */
defineProps<{
  show: boolean
  title: string
  revisions: CmsPageRevision[]
  loading: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  rollback: [revisionId: number]
}>()

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
</script>

<template>
  <FormModal :show="show" :title="`Revision history — ${title}`" size="lg" @close="emit('close')">
    <div class="space-y-3">
      <p v-if="error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">{{ error }}</p>

      <div v-if="loading" class="text-sm text-gray-500">Loading revisions…</div>
      <p v-else-if="revisions.length === 0" class="text-sm text-gray-500">
        This page has no saved revisions yet.
      </p>
      <table v-else class="min-w-full divide-y divide-gray-200 text-sm">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Revision</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Saved</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">By</th>
            <th class="px-3 py-2"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="revision in revisions" :key="revision.id">
            <td class="px-3 py-2 text-gray-900">#{{ revision.id }}</td>
            <td class="px-3 py-2 text-gray-700">{{ formatDateTime(revision.created_at) }}</td>
            <td class="px-3 py-2 text-gray-700">{{ revision.user || '—' }}</td>
            <td class="px-3 py-2 text-right">
              <button
                class="px-2.5 py-1 text-xs font-medium text-white bg-amber-600 rounded hover:bg-amber-700"
                @click="emit('rollback', revision.id)"
              >
                Roll back to this
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Close
      </button>
    </template>
  </FormModal>
</template>
