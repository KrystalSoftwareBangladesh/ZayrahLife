<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ordersApi } from '@/api/orders'
import type { TrackedOrder } from '@/api/types'
import { formatApiError } from '@/utils/apiErrors'
import { normalizeStatusValue } from '@/utils/status'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'

const invoiceNumber = ref('')
const loading = ref(false)
const submitError = ref('')
const notFound = ref(false)
const order = ref<TrackedOrder | null>(null)

const formatDate = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

const formatDateTime = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const formatAmount = (value: string | number): string => Number(value || 0).toFixed(2)

const getStatusClass = (status: string): string => {
  switch (normalizeStatusValue(status).toLowerCase()) {
    case 'delivered':
      return 'bg-green-100 text-green-700'
    case 'shipped':
    case 'out_of_delivery':
    case 'out_for_delivery':
    case 'packaged':
      return 'bg-blue-100 text-blue-700'
    case 'processing':
    case 'confirmed':
      return 'bg-yellow-100 text-yellow-700'
    case 'returned':
      return 'bg-red-100 text-red-700'
    case 'cancelled':
      return 'bg-gray-200 text-gray-600'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

const statusBadgeClass = computed(() =>
  order.value ? getStatusClass(order.value.status) : 'bg-gray-100 text-gray-700'
)

const shippingMethodName = computed(() => {
  const snapshot = order.value?.shipping_method_snapshot
  if (!snapshot) return '—'
  if (typeof snapshot === 'string') return snapshot
  return snapshot.name || snapshot.code || '—'
})

const trackOrder = async () => {
  const invoice = invoiceNumber.value.trim()
  submitError.value = ''
  notFound.value = false
  order.value = null

  if (!invoice) {
    submitError.value = 'Please enter your invoice number.'
    return
  }

  loading.value = true
  try {
    order.value = await ordersApi.trackOrderByInvoice(invoice)
  } catch (err) {
    const status = (err as { status?: number } | null)?.status
    if (status === 404) {
      notFound.value = true
    } else {
      submitError.value = formatApiError(err, 'Unable to track this order right now. Please try again.')
    }
  } finally {
    loading.value = false
  }
}

const trackAnother = () => {
  order.value = null
  notFound.value = false
  submitError.value = ''
  invoiceNumber.value = ''
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-gray-900 mb-2">Track Your Order</h1>
      <p class="text-gray-500">Enter the invoice number from your order confirmation.</p>
    </div>

    <div class="bg-white rounded-xl shadow-sm p-6 mb-8">
      <form class="flex flex-col sm:flex-row items-start sm:items-end gap-4" @submit.prevent="trackOrder">
        <div class="flex-1 w-full">
          <BaseInput
            v-model="invoiceNumber"
            label="Invoice Number"
            placeholder="e.g. INV-2026-0001"
            :disabled="loading"
          />
        </div>
        <BaseButton type="submit" :loading="loading">
          Track Order
        </BaseButton>
      </form>
      <p v-if="submitError" class="mt-3 text-sm text-red-600">{{ submitError }}</p>
    </div>

    <div v-if="notFound" class="bg-white rounded-xl shadow-sm p-8 text-center">
      <p class="text-lg font-semibold text-gray-900 mb-2">Order not found</p>
      <p class="text-gray-500">
        We couldn't find an order with that invoice number. Please check the number on your invoice and try again.
      </p>
    </div>

    <template v-if="order">
      <div class="flex flex-col sm:flex-row justify-between items-start gap-4 mb-8">
        <div>
          <h2 class="text-2xl font-bold text-gray-900 mb-2">Order {{ order.invoice_number }}</h2>
          <p class="text-gray-500">Placed on {{ formatDate(order.sale_date) }}</p>
        </div>
        <span :class="['px-4 py-2 text-sm font-medium rounded-full', statusBadgeClass]">
          {{ order.status_label }}
        </span>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6 mb-8">
        <h2 class="font-semibold text-gray-900 mb-4">Status Summary</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-gray-600">
          <div class="flex justify-between sm:flex-col sm:justify-start sm:gap-1">
            <span class="text-sm text-gray-500">Status</span>
            <span>
              <span :class="['inline-block px-3 py-1 text-sm font-medium rounded-full', statusBadgeClass]">
                {{ order.status_label }}
              </span>
            </span>
          </div>
          <div class="flex justify-between sm:flex-col sm:justify-start sm:gap-1">
            <span class="text-sm text-gray-500">Sale Date</span>
            <span>{{ formatDate(order.sale_date) }}</span>
          </div>
          <div class="flex justify-between sm:flex-col sm:justify-start sm:gap-1">
            <span class="text-sm text-gray-500">Created At</span>
            <span>{{ formatDateTime(order.created_at) }}</span>
          </div>
          <div class="flex justify-between sm:flex-col sm:justify-start sm:gap-1">
            <span class="text-sm text-gray-500">Shipping Method</span>
            <span>{{ shippingMethodName }}</span>
          </div>
        </div>
      </div>

      <div class="overflow-x-auto mb-8">
        <table class="w-full">
          <thead>
            <tr class="border-b-2 border-gray-200">
              <th class="text-left py-3 px-2 text-sm font-semibold text-gray-600">Item</th>
              <th class="text-center py-3 px-2 text-sm font-semibold text-gray-600">Qty</th>
              <th class="text-right py-3 px-2 text-sm font-semibold text-gray-600">Price</th>
              <th class="text-right py-3 px-2 text-sm font-semibold text-gray-600">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in order.items" :key="index" class="border-b border-gray-100">
              <td class="py-4 px-2">
                <p class="font-medium text-gray-900">{{ item.product_name }}</p>
                <p v-if="item.variant_name" class="text-sm text-gray-500">{{ item.variant_name }}</p>
                <p v-if="item.sku" class="text-sm text-gray-500">SKU: {{ item.sku }}</p>
              </td>
              <td class="text-center py-4 px-2 text-gray-600">{{ item.quantity }}</td>
              <td class="text-right py-4 px-2 text-gray-600">৳{{ formatAmount(item.unit_price) }}</td>
              <td class="text-right py-4 px-2 font-medium text-gray-900">৳{{ formatAmount(item.line_total) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex justify-end">
        <div class="w-full max-w-xs">
          <div class="flex justify-between py-2 text-gray-600">
            <span>Subtotal</span>
            <span>৳{{ formatAmount(order.subtotal_amount) }}</span>
          </div>
          <div class="flex justify-between py-2 text-gray-600">
            <span>Shipping</span>
            <span>{{ Number(order.shipping_amount) === 0 ? 'FREE' : `৳${formatAmount(order.shipping_amount)}` }}</span>
          </div>
          <div v-if="Number(order.discount_amount) > 0" class="flex justify-between py-2 text-green-600">
            <span>Discount</span>
            <span>-৳{{ formatAmount(order.discount_amount) }}</span>
          </div>
          <div class="flex justify-between py-2 text-gray-600">
            <span>Tax</span>
            <span>৳{{ formatAmount(order.tax_amount) }}</span>
          </div>
          <div class="flex justify-between py-3 border-t-2 border-gray-200 text-lg font-bold text-gray-900">
            <span>Total</span>
            <span>৳{{ formatAmount(order.total_amount) }}</span>
          </div>
        </div>
      </div>

      <div class="mt-8 flex flex-wrap items-center gap-4">
        <BaseButton variant="outline" @click="trackAnother">Track Another Order</BaseButton>
        <RouterLink to="/products">
          <BaseButton variant="outline">Continue Shopping</BaseButton>
        </RouterLink>
      </div>
    </template>
  </div>
</template>
