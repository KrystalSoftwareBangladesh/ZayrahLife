<script setup lang="ts">
import { watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import { useAdminProductStore } from '@/stores/admin/productStore'

const props = defineProps<{
  show: boolean
  productId: number | null
}>()
const emit = defineEmits<{ close: [] }>()

const productStore = useAdminProductStore()

const PAGE_SIZE = 20

const formatDate = (value: string): string =>
  value ? new Date(value).toLocaleString() : '-'

const load = (page: number): void => {
  if (props.productId === null) return
  void productStore.fetchPriceHistory(props.productId, page, PAGE_SIZE)
}

watch(
  () => props.show,
  visible => {
    if (visible) {
      productStore.clearError()
      load(1)
    } else {
      productStore.clearPriceHistory()
    }
  }
)
</script>

<template>
  <FormModal
    :show="props.show"
    title="Price History"
    size="lg"
    @close="emit('close')"
    @submit="emit('close')"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-500">
        Every price change of this product, newest first
        <span v-if="productStore.priceHistoryPagination.count">
          · {{ productStore.priceHistoryPagination.count }} entries
        </span>
      </p>

      <div v-if="productStore.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
        {{ productStore.error }}
      </div>

      <p v-if="productStore.priceHistoryLoading" class="text-sm text-gray-500">Loading…</p>

      <template v-else-if="productStore.priceHistory.length">
        <table class="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Changed at</th>
              <th class="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Price</th>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Changed by</th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-100">
            <tr v-for="entry in productStore.priceHistory" :key="entry.id">
              <td class="px-4 py-2 text-sm text-gray-900">{{ formatDate(entry.changed_at) }}</td>
              <td class="px-4 py-2 text-sm font-medium text-gray-900 text-right">
                ৳{{ Number(entry.price).toFixed(2) }}
              </td>
              <td class="px-4 py-2 text-sm text-gray-600">{{ entry.changed_by }}</td>
            </tr>
          </tbody>
        </table>

        <div class="flex items-center justify-between">
          <button
            type="button"
            :disabled="!productStore.priceHistoryPagination.hasPrevious"
            class="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-50"
            @click="load(productStore.priceHistoryPagination.page - 1)"
          >
            Previous
          </button>
          <span class="text-sm text-gray-500">
            Page {{ productStore.priceHistoryPagination.page }} of
            {{ Math.max(1, Math.ceil(productStore.priceHistoryPagination.count / productStore.priceHistoryPagination.pageSize)) }}
          </span>
          <button
            type="button"
            :disabled="!productStore.priceHistoryPagination.hasNext"
            class="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-50"
            @click="load(productStore.priceHistoryPagination.page + 1)"
          >
            Next
          </button>
        </div>
      </template>

      <p v-else class="text-sm text-gray-500">No price changes recorded yet.</p>
    </div>

    <template #actions>
      <button
        type="submit"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
      >
        Close
      </button>
    </template>
  </FormModal>
</template>
