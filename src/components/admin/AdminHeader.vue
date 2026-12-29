<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useAdminAuthStore } from '@/stores/admin/adminAuth'
import { productsApi } from '@/api/products'
import { customersApi } from '@/api/customers'
import { salesApi } from '@/api/sales'
import Calculator from './Calculator.vue'
import ThemeToggle from '@/components/common/ThemeToggle.vue'

const router = useRouter()
const adminAuth = useAdminAuthStore()
const showCalculator = ref(false)

const user = computed(() => adminAuth.user)

const logout = () => {
  adminAuth.logout()
  router.push({ name: 'admin-login' })
}

// ── Admin global search (issue #188/#189) ─────────────────────────
// Products, customers and orders quick jump behind Ctrl/⌘+K. The list
// endpoints carry a `search` filter, so this only ever shows what the
// admin lists already return — no new backend surface.

interface SearchResult {
  key: string
  label: string
  sub: string
  to: RouteLocationRaw
}

const searchQuery = ref('')
const searchOpen = ref(false)
const searching = ref(false)
const searchContainer = ref<HTMLElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const productResults = ref<SearchResult[]>([])
const customerResults = ref<SearchResult[]>([])
const orderResults = ref<SearchResult[]>([])

const hasResults = computed(
  () => productResults.value.length + customerResults.value.length + orderResults.value.length > 0
)

let debounceTimer: number | null = null

function clearResults(): void {
  productResults.value = []
  customerResults.value = []
  orderResults.value = []
}

async function runSearch(query: string): Promise<void> {
  if (query.trim().length < 2) {
    clearResults()
    searching.value = false
    return
  }

  searching.value = true
  const [products, customers, orders] = await Promise.allSettled([
    productsApi.list({ search: query, page_size: 4 }),
    customersApi.list({ search: query, page_size: 4 }),
    salesApi.list({ search: query, page_size: 4 })
  ])

  productResults.value = products.status === 'fulfilled'
    ? products.value.results.map(product => ({
        key: `product-${product.id}`,
        label: product.name,
        sub: product.slug || '',
        to: { name: 'admin-product-detail', params: { id: product.id } }
      }))
    : []

  customerResults.value = customers.status === 'fulfilled'
    ? customers.value.results.map(customer => ({
        key: `customer-${customer.id}`,
        label: customer.full_name || customer.email || `Customer #${customer.id}`,
        sub: customer.email || customer.phone || '',
        to: { name: 'admin-customer-detail', params: { id: customer.id } }
      }))
    : []

  orderResults.value = orders.status === 'fulfilled'
    ? orders.value.results.map(order => ({
        key: `order-${order.id}`,
        label: order.invoice_number || order.order_number || `Order #${order.id}`,
        sub: [order.customer_name, order.total_amount ? `৳${order.total_amount}` : ''].filter(Boolean).join(' · '),
        to: { name: 'admin-order-detail', params: { id: order.id } }
      }))
    : []

  searching.value = false
}

function onSearchInput(): void {
  searchOpen.value = true
  if (debounceTimer !== null) window.clearTimeout(debounceTimer)
  debounceTimer = window.setTimeout(() => {
    void runSearch(searchQuery.value)
  }, 250)
}

function openSearch(): void {
  searchOpen.value = true
}

function closeSearch(): void {
  searchOpen.value = false
}

function goTo(result: SearchResult): void {
  closeSearch()
  searchQuery.value = ''
  clearResults()
  void router.push(result.to)
}

function onEnter(): void {
  const first = productResults.value[0] ?? customerResults.value[0] ?? orderResults.value[0]
  if (first) goTo(first)
}

function focusSearch(): void {
  searchInput.value?.focus()
  openSearch()
}

// Handlers take the `Event` base type and narrow inside: the ESLint
// globals allowlist only knows the `Event`/`Node` base names.
function onGlobalKeydown(event: Event): void {
  const keyEvent = event as Event & { key: string; ctrlKey: boolean; metaKey: boolean }
  if ((keyEvent.ctrlKey || keyEvent.metaKey) && keyEvent.key.toLowerCase() === 'k') {
    keyEvent.preventDefault()
    focusSearch()
    return
  }
  if (keyEvent.key === 'Escape' && searchOpen.value) {
    closeSearch()
  }
}

function onDocumentMousedown(event: Event): void {
  const target = (event as Event & { target: Node | null }).target
  if (searchOpen.value && searchContainer.value && !searchContainer.value.contains(target)) {
    closeSearch()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
  document.addEventListener('mousedown', onDocumentMousedown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  document.removeEventListener('mousedown', onDocumentMousedown)
  if (debounceTimer !== null) window.clearTimeout(debounceTimer)
})
</script>

<template>
  <header class="sticky top-0 z-30 bg-white shadow-sm border-b border-gray-200 px-6 py-4">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-lg font-semibold text-gray-900 shrink-0">Admin Panel</h1>

      <!-- Global quick jump (Ctrl/⌘+K) -->
      <div ref="searchContainer" class="relative flex-1 max-w-xl">
        <div class="relative">
          <svg
            class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            ref="searchInput"
            v-model="searchQuery"
            type="search"
            placeholder="Search products, customers, orders…"
            class="w-full pl-9 pr-16 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            @focus="openSearch"
            @input="onSearchInput"
            @keydown.enter.prevent="onEnter"
          />
          <span
            class="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-1 rounded border border-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-400"
          >
            Ctrl K
          </span>
        </div>

        <div
          v-if="searchOpen && (searching || hasResults || searchQuery.trim().length >= 2)"
          class="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden z-50"
        >
          <div v-if="searching" class="px-4 py-3 text-sm text-gray-500">Searching…</div>
          <template v-else>
            <div v-if="!hasResults" class="px-4 py-3 text-sm text-gray-500">
              No products, customers or orders matched “{{ searchQuery }}”.
            </div>

            <div v-if="productResults.length" class="py-2">
              <div class="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Products</div>
              <button
                v-for="result in productResults"
                :key="result.key"
                type="button"
                class="w-full text-left px-4 py-2 hover:bg-gray-50 transition-colors"
                @click="goTo(result)"
              >
                <div class="text-sm font-medium text-gray-900">{{ result.label }}</div>
                <div class="text-xs text-gray-500">{{ result.sub }}</div>
              </button>
            </div>

            <div v-if="customerResults.length" class="py-2 border-t border-gray-100">
              <div class="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Customers</div>
              <button
                v-for="result in customerResults"
                :key="result.key"
                type="button"
                class="w-full text-left px-4 py-2 hover:bg-gray-50 transition-colors"
                @click="goTo(result)"
              >
                <div class="text-sm font-medium text-gray-900">{{ result.label }}</div>
                <div class="text-xs text-gray-500">{{ result.sub }}</div>
              </button>
            </div>

            <div v-if="orderResults.length" class="py-2 border-t border-gray-100">
              <div class="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Orders</div>
              <button
                v-for="result in orderResults"
                :key="result.key"
                type="button"
                class="w-full text-left px-4 py-2 hover:bg-gray-50 transition-colors"
                @click="goTo(result)"
              >
                <div class="text-sm font-medium text-gray-900">{{ result.label }}</div>
                <div class="text-xs text-gray-500">{{ result.sub }}</div>
              </button>
            </div>
          </template>
        </div>
      </div>

      <div class="flex items-center gap-4 shrink-0">
        <ThemeToggle />

        <div class="relative">
          <button
            @click="showCalculator = !showCalculator"
            class="w-10 h-10 bg-primary-600 text-white rounded-lg shadow hover:bg-primary-700 transition-colors flex items-center justify-center"
            title="Calculator"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </button>

          <div v-if="showCalculator" class="absolute top-12 right-0 z-50">
            <Calculator @close="showCalculator = false" />
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-full bg-primary-700 flex items-center justify-center text-white text-sm font-medium">
            {{ user?.full_name?.charAt(0)?.toUpperCase() || user?.username?.charAt(0)?.toUpperCase() || 'A' }}
          </div>
          <div class="text-sm">
            <div class="font-medium text-gray-900">{{ user?.full_name || user?.username }}</div>
            <div class="text-xs text-gray-500">{{ user?.email }}</div>
          </div>
        </div>

        <button
          @click="logout"
          class="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-red-600 transition-colors"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Logout
        </button>
      </div>
    </div>
  </header>
</template>
