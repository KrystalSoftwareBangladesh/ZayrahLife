<script setup lang="ts">
import type { CustomerCart } from '@/api/types'

/** Live-cart tab of the customer 360 (issue #147). */

defineProps<{
  cart: CustomerCart | null
  loading: boolean
  error: string | null
}>()
</script>

<template>
  <div>
    <div v-if="loading" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      Loading cart...
    </div>
    <div v-else-if="error" class="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center text-red-500">
      {{ error }}
    </div>
    <div v-else-if="!cart || cart.items.length === 0" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      The cart is empty.
    </div>
    <div v-else class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <table class="w-full">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
            <th class="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Qty</th>
            <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Unit Price</th>
            <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Line Total</th>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Added</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="item in cart.items" :key="item.id">
            <td class="px-4 py-3 text-sm text-gray-900">{{ item.product.name }}</td>
            <td class="px-4 py-3 text-sm text-gray-700 text-center">{{ item.quantity }}</td>
            <td class="px-4 py-3 text-sm text-gray-700 text-right">৳{{ item.unit_price }}</td>
            <td class="px-4 py-3 text-sm font-medium text-gray-900 text-right">৳{{ item.line_total }}</td>
            <td class="px-4 py-3 text-sm text-gray-500">{{ new Date(item.added_at).toLocaleDateString() }}</td>
          </tr>
        </tbody>
        <tfoot class="bg-gray-50">
          <tr>
            <td colspan="3" class="px-4 py-3 text-sm text-gray-500 text-right">
              {{ cart.total_quantity }} items · Subtotal
            </td>
            <td class="px-4 py-3 text-sm font-bold text-gray-900 text-right">৳{{ cart.subtotal }}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>
