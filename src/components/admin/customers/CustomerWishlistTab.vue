<script setup lang="ts">
import type { CustomerWishlistItem } from '@/api/types'

/**
 * Wishlist tab of the customer 360 (issue #147) — paginated
 * (`GET /api/v1/customers/{id}/wishlist/`) with load-more.
 */

defineProps<{
  items: CustomerWishlistItem[]
  loading: boolean
  error: string | null
  hasNext: boolean
}>()

const emit = defineEmits<{
  (_e: 'load-more'): void
}>()
</script>

<template>
  <div>
    <div v-if="error" class="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center text-red-500">
      {{ error }}
    </div>
    <div v-else-if="items.length === 0 && !loading" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      The wishlist is empty.
    </div>
    <div v-else class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <table class="w-full">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
            <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Price</th>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Added</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="item in items" :key="item.id">
            <td class="px-4 py-3 text-sm text-gray-900">{{ item.product.name }}</td>
            <td class="px-4 py-3 text-sm text-gray-700 text-right">৳{{ item.product.current_selling_price }}</td>
            <td class="px-4 py-3 text-sm text-gray-500">{{ new Date(item.added_at).toLocaleDateString() }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="hasNext" class="p-4 border-t border-gray-200 text-center">
        <button
          class="px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-60"
          :disabled="loading"
          @click="emit('load-more')"
        >
          {{ loading ? 'Loading...' : 'Load More' }}
        </button>
      </div>
    </div>
  </div>
</template>
