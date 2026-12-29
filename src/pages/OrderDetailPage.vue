<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useOrderStore } from '@/stores/orders'
import type { Order } from '@/stores/orders'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseModal from '@/components/common/BaseModal.vue'
import { returnRequestState } from '@/api/orders'

const route = useRoute()
const orderStore = useOrderStore()

const order = ref<Order | null>(null)
const actionError = ref('')
const actionNotice = ref('')
const cancelling = ref(false)
const downloading = ref(false)
const buyingAgain = ref(false)
const cancelConfirmOpen = ref(false)

onMounted(() => {
  orderStore.fetchOrderById(String(route.params.id)).then((loadedOrder) => {
    order.value = loadedOrder || orderStore.getOrderById(String(route.params.id))
  })
})

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

const getStatusClass = (status: string) => {
  switch (status) {
    case 'delivered':
      return 'bg-green-100 text-green-700'
    case 'shipped':
    case 'out_of_delivery':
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

const canCancel = () => order.value && order.value.status === 'pending'

// ── Returns & exchanges (issue #177) ───────────────────────────
// The shared API has no customer return surface (probe evidence in
// `src/api/orders.ts`), so this is guidance only — nothing invented:
// eligibility comes from the order status and the flow goes through
// support with the invoice number.
const returnState = computed(() => returnRequestState(order.value?.status ?? ''))
const invoiceRef = computed(() => order.value?.invoiceNumber || order.value?.id || '')
// ── End returns & exchanges ────────────────────────────────────

const cancelOrder = async () => {
  if (!order.value) return

  actionError.value = ''
  actionNotice.value = ''
  cancelling.value = true
  const result = await orderStore.cancelOrder(order.value.id)
  cancelling.value = false
  cancelConfirmOpen.value = false

  if (result.success) {
    order.value = orderStore.getOrderById(String(route.params.id)) || order.value
    actionNotice.value = 'The order has been cancelled.'
  } else {
    actionError.value = result.error || 'Failed to cancel the order'
  }
}

const downloadInvoice = async () => {
  if (!order.value) return
  actionError.value = ''
  actionNotice.value = ''
  downloading.value = true
  const result = await orderStore.downloadInvoice(order.value.id)
  downloading.value = false

  if (result.success) {
    actionNotice.value = 'Invoice PDF downloaded.'
  } else {
    actionError.value = result.error || 'Failed to download the invoice'
  }
}

const buyAgain = async () => {
  if (!order.value) return
  actionError.value = ''
  actionNotice.value = ''
  buyingAgain.value = true
  const result = await orderStore.buyAgain(order.value.id)
  buyingAgain.value = false

  const addedItems = result.added.reduce((total, line) => total + line.quantity, 0)
  if (addedItems > 0) {
    actionNotice.value = `Added ${addedItems} item${addedItems === 1 ? '' : 's'} to your cart.`
  }
  if (result.skipped.length > 0) {
    actionError.value = `Couldn't re-add: ${result.skipped.join(', ')}.`
    if (addedItems === 0) {
      actionError.value += ' These items are no longer available.'
    }
  }
  if (addedItems === 0 && result.skipped.length === 0) {
    actionError.value = orderStore.error || 'Nothing in this order can be re-added.'
  }
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <RouterLink to="/orders" class="inline-flex items-center text-gray-600 hover:text-primary-600 mb-6">
      <svg class="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
      Back to Orders
    </RouterLink>

    <div v-if="order">
      <div class="flex flex-col sm:flex-row justify-between items-start gap-4 mb-8">
        <div>
          <h1 class="text-3xl font-bold text-gray-900 mb-2">Order {{ order.invoiceNumber || order.id }}</h1>
          <p class="text-gray-500">Placed on {{ formatDate(order.date) }}</p>
        </div>
        <span :class="['px-4 py-2 text-sm font-medium rounded-full', getStatusClass(order.status)]">
          {{ order.statusLabel }}
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="font-semibold text-gray-900 mb-4">Shipping Address</h2>
          <template v-if="order.shippingAddress">
            <p class="text-gray-600">{{ order.shippingAddress.name }}</p>
            <p class="text-gray-600">{{ order.shippingAddress.street }}</p>
            <p class="text-gray-600">
              {{ order.shippingAddress.city }}, {{ order.shippingAddress.state }} {{ order.shippingAddress.zip }}
            </p>
            <p class="text-gray-600">{{ order.shippingAddress.country }}</p>
            <p v-if="order.shippingAddress.phone" class="text-gray-600">{{ order.shippingAddress.phone }}</p>
          </template>
          <p v-else class="text-gray-500">No shipping address on this order.</p>
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="font-semibold text-gray-900 mb-4">Order Summary</h2>
          <div class="space-y-2 text-gray-600">
            <div class="flex justify-between">
              <span>Subtotal</span>
              <span>৳{{ order.subtotal.toFixed(2) }}</span>
            </div>
            <div class="flex justify-between">
              <span>Shipping</span>
              <span>{{ order.shipping === 0 ? 'FREE' : `৳${order.shipping.toFixed(2)}` }}</span>
            </div>
            <div class="flex justify-between">
              <span>Tax</span>
              <span>৳{{ order.tax.toFixed(2) }}</span>
            </div>
            <div class="flex justify-between pt-2 border-t font-bold text-gray-900">
              <span>Total</span>
              <span>৳{{ order.total.toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="order.trackingNumber" class="bg-blue-50 rounded-xl p-6 mb-8">
        <h2 class="font-semibold text-blue-900 mb-2">Tracking Information</h2>
        <p class="text-blue-800">Tracking Number: <span class="font-mono">{{ order.trackingNumber }}</span></p>
      </div>

      <div class="bg-white rounded-xl shadow-sm overflow-hidden">
        <div class="px-6 py-4 border-b">
          <h2 class="font-semibold text-gray-900">Order Items</h2>
        </div>
        <div class="divide-y">
          <div
            v-for="item in order.items"
            :key="item.productId"
            class="p-6 flex gap-4"
          >
            <div class="w-20 h-20 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 font-medium flex-shrink-0">
              {{ item.name.substring(0, 2).toUpperCase() }}
            </div>
            <div class="flex-1">
              <h3 class="font-medium text-gray-900">{{ item.name }}</h3>
              <p v-if="item.color || item.size" class="text-sm text-gray-500 mt-1">
                <span v-if="item.color">{{ item.color }}</span>
                <span v-if="item.color && item.size"> / </span>
                <span v-if="item.size">Size {{ item.size }}</span>
              </p>
              <p class="text-sm text-gray-500 mt-1">Quantity: {{ item.quantity }}</p>
            </div>
            <div class="text-right">
              <p class="font-medium text-gray-900">৳{{ (item.price * item.quantity).toFixed(2) }}</p>
              <p class="text-sm text-gray-500">৳{{ item.price.toFixed(2) }} each</p>
            </div>
          </div>
        </div>
      </div>

      <!-- issue #177: returns & exchanges — support-handled guidance (the
           API exposes no customer return surface; see src/api/orders.ts). -->
      <div class="mt-8 bg-white rounded-xl shadow-sm p-6">
        <h2 class="font-semibold text-gray-900 mb-2">Returns & Exchanges</h2>
        <p v-if="returnState === 'ELIGIBLE'" class="text-gray-600">
          This order is eligible for a return or exchange under our 30-day return policy.
          Contact our support team with your invoice number
          <span class="font-mono font-medium text-gray-900">{{ invoiceRef }}</span>
          and the items you would like to return.
        </p>
        <p v-else-if="returnState === 'ALREADY_RETURNED'" class="text-gray-600">
          This order has been returned. Our support team processes refunds for returned
          orders — reach out with your invoice number
          <span class="font-mono font-medium text-gray-900">{{ invoiceRef }}</span>
          if you have any questions.
        </p>
        <p v-else class="text-gray-600">
          Returns and exchanges are available for delivered orders. If you need help with
          this order, contact our support team with your invoice number
          <span class="font-mono font-medium text-gray-900">{{ invoiceRef }}</span>.
        </p>
      </div>

      <div class="mt-6">
        <p v-if="actionNotice" class="text-sm text-green-600 mb-3">{{ actionNotice }}</p>
        <p v-if="actionError" class="text-sm text-red-600 mb-3">{{ actionError }}</p>
        <div class="flex flex-wrap gap-4">
          <RouterLink :to="{ name: 'invoice', params: { orderId: order.id } }">
            <BaseButton variant="outline">View Invoice</BaseButton>
          </RouterLink>
          <BaseButton variant="outline" :loading="downloading" @click="downloadInvoice">
            Download PDF
          </BaseButton>
          <BaseButton variant="outline" :loading="buyingAgain" @click="buyAgain">
            Buy again
          </BaseButton>
          <BaseButton v-if="canCancel()" variant="danger" :loading="cancelling" @click="cancelConfirmOpen = true">
            Cancel Order
          </BaseButton>
        </div>
      </div>

      <BaseModal
        :show="cancelConfirmOpen"
        title="Cancel Order"
        @close="cancelConfirmOpen = false"
      >
        <p class="text-gray-600">
          Cancel order {{ order.invoiceNumber || order.id }}? This cannot be undone.
        </p>
        <template #footer>
          <div class="flex gap-3">
            <BaseButton variant="danger" :loading="cancelling" @click="cancelOrder">
              Cancel Order
            </BaseButton>
            <BaseButton variant="ghost" @click="cancelConfirmOpen = false">Keep Order</BaseButton>
          </div>
        </template>
      </BaseModal>
    </div>

    <div v-else class="text-center py-16">
      <p class="text-gray-500 mb-4">Order not found.</p>
      <RouterLink to="/orders">
        <BaseButton>View All Orders</BaseButton>
      </RouterLink>
    </div>
  </div>
</template>
