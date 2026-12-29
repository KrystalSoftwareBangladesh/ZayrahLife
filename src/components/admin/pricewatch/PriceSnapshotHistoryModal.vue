<script setup lang="ts">
import FormModal from '@/components/admin/FormModal.vue'
import PriceValue from './PriceValue.vue'
import FetchStatusBadge from './FetchStatusBadge.vue'
import type { PriceSnapshotView } from '@/stores/admin/priceWatchComparisonStore'

defineProps<{
  show: boolean
  /** Human label of the link whose history is shown. */
  linkLabel: string
  snapshots: PriceSnapshotView[]
  loading: boolean
  error: string | null
  hasNext: boolean
}>()

defineEmits<{
  close: []
  loadMore: []
}>()

const formatDate = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—')
</script>

<template>
  <FormModal
    :show="show"
    :title="`Price history — ${linkLabel}`"
    size="xl"
    @close="$emit('close')"
  >
    <p class="text-xs text-gray-500 mb-3">
      Every fetch attempt, failures included, newest first. A gap here is a visible gap in the
      price history — nothing is invented.
    </p>

    <div v-if="error" class="p-3 mb-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
      {{ error }}
    </div>

    <div class="overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-200 text-sm">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Fetched</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Regular</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">HTTP</th>
            <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Error</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-if="loading && snapshots.length === 0">
            <td colspan="6" class="px-3 py-8 text-center text-gray-500">Loading…</td>
          </tr>
          <tr v-else-if="snapshots.length === 0">
            <td colspan="6" class="px-3 py-8 text-center text-gray-500">
              No fetch attempts yet — the link has not been fetched.
            </td>
          </tr>
          <tr v-for="snapshot in snapshots" :key="snapshot.id">
            <td class="px-3 py-2 whitespace-nowrap text-xs text-gray-500">{{ formatDate(snapshot.fetchedAt) }}</td>
            <td class="px-3 py-2"><FetchStatusBadge :status="snapshot.status" size="sm" /></td>
            <td class="px-3 py-2 font-medium">
              <PriceValue :price="snapshot.price" :currency="snapshot.currency" />
            </td>
            <td class="px-3 py-2">
              <PriceValue :price="snapshot.regularPrice" :currency="snapshot.currency" />
            </td>
            <td class="px-3 py-2 text-xs text-gray-500">{{ snapshot.httpStatus ?? '—' }}</td>
            <td class="px-3 py-2 text-xs text-red-600 max-w-[220px] truncate">{{ snapshot.errorMessage || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #actions>
      <button
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="$emit('close')"
      >
        Close
      </button>
      <button
        v-if="hasNext"
        type="button"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
        :disabled="loading"
        @click="$emit('loadMore')"
      >
        {{ loading ? 'Loading…' : 'Load more' }}
      </button>
    </template>
  </FormModal>
</template>
