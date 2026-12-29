<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useOrderStore } from '@/stores/orders'
import type { Order } from '@/stores/orders'
import { useAuthStore } from '@/stores/auth'
import BaseButton from '@/components/common/BaseButton.vue'

const orderStore = useOrderStore()
const authStore = useAuthStore()

const orders = computed(() => orderStore.sortedOrders)
const isLoggedIn = computed(() => authStore.isAuthenticated)

// ── History filters (issue #162) ─────────────────────────────────
// Client-side over the customer's loaded orders: the customer orders API
// returns the full history in one call, so no extra round-trips here.
const statusFilter = ref('')
const dateFrom = ref('')
const dateTo = ref('')

const statusOptions = computed(() => {
  const seen = new Map<string, string>()
  for (const order of orders.value) {
    if (!seen.has(order.status)) seen.set(order.status, order.statusLabel)
  }
  return [...seen.entries()].map(([value, label]) => ({ value, label }))
})

const filteredOrders = computed(() =>
  orders.value.filter(order => {
    if (statusFilter.value && order.status !== statusFilter.value) return false
    // Both the order dates and the inputs are day-granular ('YYYY-MM-DD…').
    const day = String(order.date).slice(0, 10)
    if (dateFrom.value && day < dateFrom.value) return false
    if (dateTo.value && day > dateTo.value) return false
    return true
  })
)

const hasFilters = computed(() => Boolean(statusFilter.value || dateFrom.value || dateTo.value))

const clearFilters = () => {
  statusFilter.value = ''
  dateFrom.value = ''
  dateTo.value = ''
}

// ── Per-order actions (invoice PDF + buy again) ──────────────────

interface CardAction {
  downloading: boolean
  buying: boolean
  message: string
  error: string
}

const actionState = ref<Record<string, CardAction>>({})

const ensureAction = (orderId: string): CardAction => {
  if (!actionState.value[orderId]) {
    actionState.value[orderId] = { downloading: false, buying: false, message: '', error: '' }
  }
  return actionState.value[orderId]
}

const downloadInvoice = async (order: Order) => {
  const state = ensureAction(order.id)
  state.downloading = true
  state.message = ''
  state.error = ''

  const result = await orderStore.downloadInvoice(order.id)
  state.downloading = false

  if (result.success) {
    state.message = 'Invoice PDF downloaded.'
  } else {
    state.error = result.error || 'Failed to download the invoice'
  }
}

const buyAgain = async (order: Order) => {
  const state = ensureAction(order.id)
  state.buying = true
  state.message = ''
  state.error = ''

  const result = await orderStore.buyAgain(order.id)
  state.buying = false

  const addedItems = result.added.reduce((total, line) => total + line.quantity, 0)
  if (addedItems > 0) {
    state.message = `Added ${addedItems} item${addedItems === 1 ? '' : 's'} to your cart.`
  }
  if (result.skipped.length > 0) {
    state.error = `Couldn't re-add: ${result.skipped.join(', ')}.`
    if (addedItems === 0) {
      state.error += ' These items are no longer available.'
    }
  }
  if (addedItems === 0 && result.skipped.length === 0) {
    state.error = orderStore.error || 'Nothing in this order can be re-added.'
  }
}

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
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

onMounted(() => {
  void orderStore.fetchOrders()
})
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <h1 class="text-3xl font-bold text-gray-900 mb-8">My Orders</h1>

    <div v-if="!isLoggedIn" class="text-center py-16 bg-white rounded-xl shadow-sm">
      <svg class="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
      <h2 class="text-xl font-semibold text-gray-900 mb-2">Please sign in</h2>
      <p class="text-gray-500 mb-6">Sign in to view your order history</p>
      <RouterLink to="/login">
        <BaseButton>Sign In</BaseButton>
      </RouterLink>
    </div>

    <div v-else-if="orders.length === 0" class="text-center py-16 bg-white rounded-xl shadow-sm">
      <svg class="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002 2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
      <h2 class="text-xl font-semibold text-gray-900 mb-2">No orders yet</h2>
      <p class="text-gray-500 mb-6">Start shopping to see your orders here</p>
      <RouterLink to="/products">
        <BaseButton>Browse Products</BaseButton>
      </RouterLink>
    </div>

    <template v-else>
      <!-- Filter bar -->
      <div class="bg-white rounded-xl shadow-sm p-4 mb-6">
        <div class="flex flex-wrap items-end gap-4">
          <div>
            <label for="order-status-filter" class="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              id="order-status-filter"
              v-model="statusFilter"
              class="w-44 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">All statuses</option>
              <option v-for="option in statusOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
          <div>
            <label for="order-date-from" class="block text-sm font-medium text-gray-700 mb-1">From</label>
            <input
              id="order-date-from"
              v-model="dateFrom"
              type="date"
              class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label for="order-date-to" class="block text-sm font-medium text-gray-700 mb-1">To</label>
            <input
              id="order-date-to"
              v-model="dateTo"
              type="date"
              class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <button
            v-if="hasFilters"
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            @click="clearFilters"
          >
            Clear
          </button>
          <div class="text-sm text-gray-500 ml-auto">
            {{ filteredOrders.length }} of {{ orders.length }} orders
          </div>
        </div>
      </div>

      <div v-if="filteredOrders.length === 0" class="text-center py-16 bg-white rounded-xl shadow-sm">
        <h2 class="text-xl font-semibold text-gray-900 mb-2">No matching orders</h2>
        <p class="text-gray-500 mb-6">No order matches the selected status and date range.</p>
        <BaseButton variant="outline" @click="clearFilters">Clear Filters</BaseButton>
      </div>

      <div v-else class="space-y-4">
        <div
          v-for="order in filteredOrders"
          :key="order.id"
          class="bg-white rounded-xl shadow-sm overflow-hidden"
        >
          <div class="p-6">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div>
                <div class="flex items-center gap-3">
                  <h2 class="text-lg font-semibold text-gray-900">{{ order.invoiceNumber || order.id }}</h2>
                  <span :class="['px-2 py-1 text-xs font-medium rounded-full', getStatusClass(order.status)]">
                    {{ order.statusLabel }}
                  </span>
                </div>
                <p class="text-sm text-gray-500 mt-1">Placed on {{ formatDate(order.date) }}</p>
              </div>
              <div class="text-right">
                <p class="text-lg font-bold text-gray-900">৳{{ order.total.toFixed(2) }}</p>
                <p class="text-sm text-gray-500">{{ order.itemCount }} item(s)</p>
              </div>
            </div>

            <div class="flex flex-wrap gap-3">
              <RouterLink :to="{ name: 'invoice', params: { orderId: order.id } }">
                <BaseButton variant="outline" size="sm">View Invoice</BaseButton>
              </RouterLink>
              <BaseButton
                variant="outline"
                size="sm"
                :loading="!!actionState[order.id]?.downloading"
                @click="downloadInvoice(order)"
              >
                Download PDF
              </BaseButton>
              <BaseButton
                variant="outline"
                size="sm"
                :loading="!!actionState[order.id]?.buying"
                @click="buyAgain(order)"
              >
                Buy again
              </BaseButton>
              <RouterLink :to="{ name: 'order-detail', params: { id: order.id } }">
                <BaseButton variant="ghost" size="sm">Order Details</BaseButton>
              </RouterLink>
            </div>

            <p v-if="actionState[order.id]?.message" class="mt-3 text-sm text-green-600">
              {{ actionState[order.id].message }}
            </p>
            <p v-if="actionState[order.id]?.error" class="mt-1 text-sm text-red-600">
              {{ actionState[order.id].error }}
            </p>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
