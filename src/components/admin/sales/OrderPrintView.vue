<script setup lang="ts">
import type { AdminOrder } from '@/stores/admin/orderStore'

/**
 * Printable order view (issue #145): a print-optimized sheet for an admin
 * order. `window.print()` prints only the sheet (see the print stylesheet
 * below); the rest of the admin shell is hidden.
 */

defineProps<{
  order: AdminOrder
}>()

const emit = defineEmits<{
  (_e: 'close'): void
}>()

function printNow(): void {
  window.print()
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString()
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4 print-overlay">
      <div class="order-print-sheet mx-auto max-w-3xl bg-white rounded-lg shadow-xl p-8">
        <div class="flex items-start justify-between border-b border-gray-300 pb-4">
          <div>
            <h1 class="text-2xl font-bold text-gray-900">ZayrahLife</h1>
            <p class="text-sm text-gray-500">Order Summary</p>
          </div>
          <div class="text-right text-sm text-gray-700">
            <p class="font-mono font-semibold text-gray-900">{{ order.id }}</p>
            <p v-if="order.invoiceNumber">Invoice: {{ order.invoiceNumber }}</p>
            <p>Date: {{ formatDate(order.saleDate) }}</p>
            <p>Channel: {{ order.channel }}</p>
            <p>Status: {{ order.status }}</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-6 py-4 text-sm">
          <div>
            <h2 class="font-semibold text-gray-900 mb-1">Bill To</h2>
            <p class="text-gray-800">{{ order.customerName }}</p>
            <p class="text-gray-600">{{ order.customerEmail || '-' }}</p>
          </div>
          <div>
            <h2 class="font-semibold text-gray-900 mb-1">Ship To</h2>
            <p class="text-gray-800 whitespace-pre-line">{{ order.shippingAddress || '-' }}</p>
          </div>
        </div>

        <table class="w-full text-sm border border-gray-300">
          <thead class="bg-gray-100">
            <tr>
              <th class="px-3 py-2 text-left border-b border-gray-300">Product</th>
              <th class="px-3 py-2 text-left border-b border-gray-300">Variant</th>
              <th class="px-3 py-2 text-center border-b border-gray-300">Qty</th>
              <th class="px-3 py-2 text-right border-b border-gray-300">Price</th>
              <th class="px-3 py-2 text-right border-b border-gray-300">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in order.items" :key="`${item.productId}-${item.variantId || item.name}`">
              <td class="px-3 py-2 border-b border-gray-200">{{ item.name }}</td>
              <td class="px-3 py-2 border-b border-gray-200">{{ item.variant || '-' }}</td>
              <td class="px-3 py-2 border-b border-gray-200 text-center">{{ item.quantity }}</td>
              <td class="px-3 py-2 border-b border-gray-200 text-right">৳{{ item.price.toFixed(2) }}</td>
              <td class="px-3 py-2 border-b border-gray-200 text-right">৳{{ (item.price * item.quantity).toFixed(2) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" class="px-3 py-2 text-right text-gray-600">Subtotal</td>
              <td class="px-3 py-2 text-right">৳{{ order.subtotal.toFixed(2) }}</td>
            </tr>
            <tr>
              <td colspan="4" class="px-3 py-2 text-right text-gray-600">Shipping</td>
              <td class="px-3 py-2 text-right">৳{{ order.shipping.toFixed(2) }}</td>
            </tr>
            <tr>
              <td colspan="4" class="px-3 py-2 text-right text-gray-600">Tax</td>
              <td class="px-3 py-2 text-right">৳{{ order.tax.toFixed(2) }}</td>
            </tr>
            <tr>
              <td colspan="4" class="px-3 py-2 text-right font-bold">Total</td>
              <td class="px-3 py-2 text-right font-bold">৳{{ order.total.toFixed(2) }}</td>
            </tr>
          </tfoot>
        </table>

        <div class="mt-4 text-sm text-gray-700">
          <p><span class="font-semibold">Payment:</span> {{ order.paymentMethod }} ({{ order.paymentStatus || 'UNPAID' }})</p>
          <p v-if="order.notes"><span class="font-semibold">Notes:</span> {{ order.notes }}</p>
        </div>

        <div class="mt-6 flex justify-end gap-3 print:hidden">
          <button
            class="px-4 py-2 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700"
            @click="printNow"
          >
            Print
          </button>
          <button
            class="px-4 py-2 text-sm font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
            @click="emit('close')"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style>
@media print {
  body * {
    visibility: hidden;
  }

  .order-print-sheet,
  .order-print-sheet * {
    visibility: visible;
  }

  .order-print-sheet {
    position: absolute;
    inset: 0;
    margin: 0;
    max-width: none;
    border-radius: 0;
    box-shadow: none;
  }
}
</style>
