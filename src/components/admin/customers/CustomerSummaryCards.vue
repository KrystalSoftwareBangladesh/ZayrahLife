<script setup lang="ts">
import type { CustomerSummaryView } from '@/stores/admin/customerStore'

/**
 * Summary cards of the customer 360 (issue #147): LTV, AOV, order counts,
 * return rate and the last order, mapped from
 * `GET /api/v1/customers/{id}/summary/`.
 */

defineProps<{
  summary: CustomerSummaryView | null
  loading: boolean
  error: string | null
}>()

function money(value: number | null): string {
  return value == null ? '—' : `৳${value.toFixed(2)}`
}
</script>

<template>
  <div>
    <div v-if="loading" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      Loading summary...
    </div>
    <div v-else-if="error" class="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center text-red-500">
      {{ error }}
    </div>
    <div v-else-if="!summary" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      No summary data.
    </div>
    <div v-else class="grid grid-cols-2 md:grid-cols-3 gap-4">
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <p class="text-sm text-gray-500">Net Lifetime Value</p>
        <p class="text-xl font-bold text-gray-900">{{ money(summary.netLtv) }}</p>
      </div>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <p class="text-sm text-gray-500">Average Order Value</p>
        <p class="text-xl font-bold text-gray-900">{{ money(summary.averageOrderValue) }}</p>
      </div>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <p class="text-sm text-gray-500">Total Orders</p>
        <p class="text-xl font-bold text-gray-900">{{ summary.totalOrders }}</p>
      </div>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <p class="text-sm text-gray-500">Delivered Orders</p>
        <p class="text-xl font-bold text-green-700">{{ summary.deliveredOrders }}</p>
      </div>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <p class="text-sm text-gray-500">Cancelled / Returned</p>
        <p class="text-xl font-bold text-gray-900">
          {{ summary.cancelledOrders }}
          <span class="text-gray-400">/</span>
          {{ summary.returnedOrders }}
        </p>
      </div>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <p class="text-sm text-gray-500">Return Rate</p>
        <p class="text-xl font-bold text-gray-900">
          {{ summary.returnRate == null ? '—' : `${summary.returnRate}%` }}
        </p>
      </div>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 col-span-2 md:col-span-3">
        <p class="text-sm text-gray-500">Last Order</p>
        <p v-if="summary.lastOrder" class="text-gray-900">
          <span class="font-mono font-medium">{{ summary.lastOrder.invoice_number || `#${summary.lastOrder.id}` }}</span>
          · {{ summary.lastOrder.sale_date }}
          <span class="ml-2 px-2 py-0.5 text-xs font-medium rounded bg-gray-100 text-gray-700 capitalize">
            {{ summary.lastOrder.status.toLowerCase() }}
          </span>
        </p>
        <p v-else class="text-gray-500">No orders yet.</p>
      </div>
    </div>
  </div>
</template>
