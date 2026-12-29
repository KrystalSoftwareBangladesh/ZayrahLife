<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { onMounted, ref, watch } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import PriceValue from '@/components/admin/pricewatch/PriceValue.vue'
import FetchStatusBadge from '@/components/admin/pricewatch/FetchStatusBadge.vue'
import PriceSnapshotHistoryModal from '@/components/admin/pricewatch/PriceSnapshotHistoryModal.vue'
import { useAdminPriceWatchStore } from '@/stores/admin/priceWatchStore'
import {
  useAdminPriceWatchComparisonStore,
  type MoneyValue
} from '@/stores/admin/priceWatchComparisonStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type {
  PriceWatchCompetitor,
  PriceWatchFetcherType,
  PriceWatchProductLink
} from '@/api/types'

// Permission seam: verified against the backend's ModelPermissionAccess
// (`price_watch_api` model permissions + the custom `refresh` mapping).
// Issue #170: the codenames themselves are centralised in ADMIN_PERMISSIONS.
const PERMISSIONS = {
  addCompetitor: ADMIN_PERMISSIONS.addCompetitor,
  changeCompetitor: ADMIN_PERMISSIONS.changeCompetitor,
  deleteCompetitor: ADMIN_PERMISSIONS.deleteCompetitor,
  addLink: ADMIN_PERMISSIONS.addCompetitorProductLink,
  changeLink: ADMIN_PERMISSIONS.changeCompetitorProductLink,
  deleteLink: ADMIN_PERMISSIONS.deleteCompetitorProductLink,
  refreshPrices: ADMIN_PERMISSIONS.refreshCompetitorPrices
} as const

const store = useAdminPriceWatchStore()
const insightStore = useAdminPriceWatchComparisonStore()
const { can } = useAdminPermissions()

type TabKey = 'competitors' | 'links' | 'comparison'
const activeTab = ref<TabKey>('competitors')

const tabs: Array<{ key: TabKey; label: string }> = [
  { key: 'competitors', label: 'Competitors' },
  { key: 'links', label: 'Product Links' },
  { key: 'comparison', label: 'Price Comparison' }
]

const searchTimeout = ref<number | null>(null)
const debounce = (fn: () => void) => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(fn, 400)
}

// ── Competitors tab ─────────────────────────────────────────────
const competitorSearch = ref('')
const competitorStatus = ref<'' | 'true' | 'false'>('')
const competitorFetcher = ref<'' | PriceWatchFetcherType>('')

const showCompetitorModal = ref(false)
const editingCompetitorId = ref<number | null>(null)
const competitorForm = ref({
  name: '',
  website: '',
  fetcherType: 'DIRECT_HTTP' as PriceWatchFetcherType,
  priceSelector: '',
  isActive: true
})
const competitorFormError = ref('')
const confirmDeleteCompetitor = ref<PriceWatchCompetitor | null>(null)

const competitorColumns = [
  { key: 'name', label: 'Name', width: '200px' },
  { key: 'website', label: 'Website' },
  { key: 'fetcher_type', label: 'Fetcher', width: '140px' },
  { key: 'is_active', label: 'Status', width: '110px' },
  { key: 'actions', label: 'Actions', width: '180px' }
]

const fetcherOptions = [
  { value: 'DIRECT_HTTP', label: 'Direct HTTP' },
  { value: 'BROWSER', label: 'Browser (reserved)' }
]

const applyCompetitorFilters = () => {
  void store.fetchCompetitors({
    search: competitorSearch.value.trim() || undefined,
    is_active: competitorStatus.value === '' ? undefined : competitorStatus.value === 'true',
    fetcher_type: competitorFetcher.value || undefined,
    page: 1
  })
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasCompetitorFilters = () =>
  Boolean(competitorSearch.value.trim() || competitorStatus.value || competitorFetcher.value)

const clearCompetitorFilters = () => {
  competitorSearch.value = ''
  competitorStatus.value = ''
  competitorFetcher.value = ''
  applyCompetitorFilters()
}

const openCompetitorForm = (competitor?: PriceWatchCompetitor) => {
  editingCompetitorId.value = competitor?.id ?? null
  competitorForm.value = {
    name: competitor?.name ?? '',
    website: competitor?.website ?? '',
    fetcherType: competitor?.fetcher_type ?? 'DIRECT_HTTP',
    priceSelector: competitor?.price_selector ?? '',
    isActive: competitor?.is_active ?? true
  }
  competitorFormError.value = ''
  showCompetitorModal.value = true
}

const submitCompetitorForm = async () => {
  const form = competitorForm.value
  if (!form.name.trim()) {
    competitorFormError.value = 'The competitor name is required.'
    return
  }
  if (!/^https?:\/\//i.test(form.website.trim())) {
    competitorFormError.value = 'The website must start with http:// or https://.'
    return
  }

  const result = await store.saveCompetitor(
    {
      name: form.name.trim(),
      website: form.website.trim(),
      fetcher_type: form.fetcherType,
      price_selector: form.priceSelector.trim(),
      is_active: form.isActive
    },
    editingCompetitorId.value ?? undefined
  )

  if (result.success) {
    showCompetitorModal.value = false
  } else {
    competitorFormError.value = result.error
  }
}

const runDeleteCompetitor = async () => {
  if (!confirmDeleteCompetitor.value) return
  // The store records a failure in `competitorsError`, shown above the table.
  await store.deleteCompetitor(confirmDeleteCompetitor.value.id)
  confirmDeleteCompetitor.value = null
}

// ── Product links tab ───────────────────────────────────────────
const linkSearch = ref('')
const linkCompetitorFilter = ref<'' | number>('')
const linkStatus = ref<'' | 'true' | 'false'>('')

const showLinkModal = ref(false)
const editingLinkId = ref<number | null>(null)
const linkForm = ref({
  productId: '' as '' | number,
  competitorId: '' as '' | number,
  url: '',
  isActive: true
})
const linkFormError = ref('')
const confirmDeleteLink = ref<PriceWatchProductLink | null>(null)
const refreshNotice = ref('')

const historyTarget = ref<{ id: number; label: string } | null>(null)

const linkColumns = [
  { key: 'product', label: 'Product', width: '170px' },
  { key: 'competitor', label: 'Competitor', width: '140px' },
  { key: 'url', label: 'URL' },
  { key: 'latestPrice', label: 'Last price', width: '120px' },
  { key: 'fetchStatus', label: 'Fetch', width: '130px' },
  { key: 'fetchedAt', label: 'Fetched', width: '150px' },
  { key: 'is_active', label: 'Status', width: '100px' },
  { key: 'actions', label: 'Actions', width: '280px' }
]

const applyLinkFilters = () => {
  void store.fetchLinks({
    search: linkSearch.value.trim() || undefined,
    competitor: linkCompetitorFilter.value === '' ? undefined : Number(linkCompetitorFilter.value),
    is_active: linkStatus.value === '' ? undefined : linkStatus.value === 'true',
    page: 1
  })
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasLinkFilters = () =>
  Boolean(linkSearch.value.trim() || linkCompetitorFilter.value !== '' || linkStatus.value)

const clearLinkFilters = () => {
  linkSearch.value = ''
  linkCompetitorFilter.value = ''
  linkStatus.value = ''
  applyLinkFilters()
}

const openLinkForm = async (link?: PriceWatchProductLink) => {
  editingLinkId.value = link?.id ?? null
  linkForm.value = {
    productId: link?.product.id ?? '',
    competitorId: link?.competitor.id ?? '',
    url: link?.url ?? '',
    isActive: link?.is_active ?? true
  }
  linkFormError.value = ''
  if (store.productOptions.length === 0) await store.fetchProductOptions()
  if (store.competitorOptions.length === 0) await store.fetchCompetitorOptions()
  showLinkModal.value = true
}

const submitLinkForm = async () => {
  const form = linkForm.value
  if (form.productId === '' || form.competitorId === '') {
    linkFormError.value = 'Choose a product and a competitor.'
    return
  }
  if (!/^https?:\/\//i.test(form.url.trim())) {
    linkFormError.value = 'The competitor product URL must start with http:// or https://.'
    return
  }

  // Saving records the URL only — no price is fetched now. Use
  // Refresh (or the background task) to fetch one.
  const result = await store.saveLink(
    {
      product: Number(form.productId),
      competitor: Number(form.competitorId),
      url: form.url.trim(),
      is_active: form.isActive
    },
    editingLinkId.value ?? undefined
  )

  if (result.success) {
    showLinkModal.value = false
  } else {
    linkFormError.value = result.error
  }
}

const runDeleteLink = async () => {
  if (!confirmDeleteLink.value) return
  // The store records a failure in `linksError`, shown above the table.
  await store.deleteLink(confirmDeleteLink.value.id)
  confirmDeleteLink.value = null
}

const requestRefresh = async (link: { id: number; competitor: { name: string } }, event?: Event) => {
  event?.stopPropagation()
  const result = await store.refreshLink(link.id)
  refreshNotice.value = result.success
    ? `Refresh queued for ${link.competitor.name} — the new price shows up in the history once the fetch has run.`
    : result.error || 'Failed to queue the refresh'
}

const openHistory = (
  link: { id: number; product: { name: string }; competitor: { name: string } },
  event?: Event
) => {
  event?.stopPropagation()
  historyTarget.value = {
    id: link.id,
    label: `${link.product.name} vs ${link.competitor.name}`
  }
  void insightStore.fetchSnapshots(link.id)
}

const closeHistory = () => {
  historyTarget.value = null
  insightStore.clearSnapshots()
}

// ── Comparison tab ──────────────────────────────────────────────
const comparisonProductId = ref<'' | number>('')

const loadComparison = () => {
  if (comparisonProductId.value === '') return
  void insightStore.fetchComparison(Number(comparisonProductId.value))
}

const deltaClass = (delta: MoneyValue): string => {
  if (delta === null) return 'text-gray-400'
  const value = Number(delta)
  if (Number.isNaN(value)) return 'text-gray-700'
  // Positive delta = competitor is more expensive than us.
  if (value > 0) return 'text-green-700'
  if (value < 0) return 'text-red-700'
  return 'text-gray-700'
}

const formatDate = (value?: string | null) => (value ? new Date(value).toLocaleString() : '—')

watch(activeTab, tab => {
  if (tab === 'links' && store.links.length === 0) void store.fetchLinks()
  if (tab === 'links' && store.competitorOptions.length === 0) void store.fetchCompetitorOptions()
  if (tab === 'comparison' && store.productOptions.length === 0) void store.fetchProductOptions()
})

onMounted(() => {
  void store.fetchCompetitors()
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Competitor Price Watch</h1>
      <p class="text-gray-500 mt-1">
        Competitors, product links and the price comparison — recording a link never fetches a price
      </p>
    </div>

    <div class="border-b border-gray-200">
      <nav class="flex gap-6">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="pb-3 text-sm font-medium border-b-2 transition-colors"
          :class="activeTab === tab.key
            ? 'border-primary-600 text-primary-700'
            : 'border-transparent text-gray-500 hover:text-gray-700'"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </nav>
    </div>

    <!-- ── Competitors ─────────────────────────────────────────── -->
    <template v-if="activeTab === 'competitors'">
      <ErrorState
        v-if="store.competitorsError"
        :message="store.competitorsError"
        @retry="store.fetchCompetitors()"
      />

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div class="flex flex-wrap items-end gap-4">
          <div class="flex-1 min-w-[200px] max-w-md">
            <FormInput
              v-model="competitorSearch"
              placeholder="Search name or website..."
              @input="debounce(applyCompetitorFilters)"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              v-model="competitorStatus"
              class="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="applyCompetitorFilters"
            >
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Fetcher</label>
            <select
              v-model="competitorFetcher"
              class="w-44 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="applyCompetitorFilters"
            >
              <option value="">All</option>
              <option v-for="option in fetcherOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
          <button
            v-if="hasCompetitorFilters()"
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            @click="clearCompetitorFilters"
          >
            Clear
          </button>
          <div class="text-sm text-gray-500 ml-auto">
            {{ store.competitorsPagination.count }} competitors
          </div>
          <button
            v-if="can(PERMISSIONS.addCompetitor)"
            class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
            @click="openCompetitorForm()"
          >
            Add Competitor
          </button>
        </div>
      </div>

      <DataTable
        :columns="competitorColumns"
        :data="store.competitors"
        :loading="store.competitorsLoading"
      >
        <template #name="{ row }">
          <div>
            <p class="font-medium">{{ row.name }}</p>
            <p v-if="row.price_selector" class="text-xs text-gray-400 truncate max-w-[180px]">
              selector: {{ row.price_selector }}
            </p>
          </div>
        </template>
        <template #website="{ row }">
          <a
            :href="row.website"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary-600 hover:underline break-all"
            @click.stop
          >
            {{ row.website }}
          </a>
        </template>
        <template #fetcher_type="{ row }">
          <span class="text-xs text-gray-500">
            {{ row.fetcher_type === 'BROWSER' ? 'Browser (reserved)' : 'Direct HTTP' }}
          </span>
        </template>
        <template #is_active="{ row }">
          <StatusBadge :status="row.is_active ? 'ACTIVE' : 'INACTIVE'" size="sm" />
        </template>
        <template #actions="{ row }">
          <div class="flex items-center gap-2" @click.stop>
            <button
              v-if="can(PERMISSIONS.changeCompetitor)"
              class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
              @click="openCompetitorForm(row)"
            >
              Edit
            </button>
            <button
              v-if="can(PERMISSIONS.deleteCompetitor)"
              class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
              @click="confirmDeleteCompetitor = row"
            >
              Delete
            </button>
          </div>
        </template>
      </DataTable>

      <div v-if="store.competitorsPagination.count > store.competitorsPagination.pageSize" class="flex justify-center gap-2">
        <button
          :disabled="!store.competitorsPagination.hasPrevious"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="store.setCompetitorPage(store.competitorsPagination.page - 1)"
        >
          Previous
        </button>
        <span class="px-3 py-1">
          Page {{ store.competitorsPagination.page }} of {{ Math.ceil(store.competitorsPagination.count / store.competitorsPagination.pageSize) }}
        </span>
        <button
          :disabled="!store.competitorsPagination.hasNext"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="store.setCompetitorPage(store.competitorsPagination.page + 1)"
        >
          Next
        </button>
      </div>
    </template>

    <!-- ── Product links ───────────────────────────────────────── -->
    <template v-else-if="activeTab === 'links'">
      <ErrorState
        v-if="store.linksError"
        :message="store.linksError"
        @retry="store.fetchLinks()"
      />
      <div v-if="refreshNotice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
        {{ refreshNotice }}
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div class="flex flex-wrap items-end gap-4">
          <div class="flex-1 min-w-[200px] max-w-md">
            <FormInput
              v-model="linkSearch"
              placeholder="Search URL, product or competitor..."
              @input="debounce(applyLinkFilters)"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Competitor</label>
            <select
              v-model="linkCompetitorFilter"
              class="w-44 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="applyLinkFilters"
            >
              <option value="">All</option>
              <option v-for="option in store.competitorOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              v-model="linkStatus"
              class="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              @change="applyLinkFilters"
            >
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
          <button
            v-if="hasLinkFilters()"
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            @click="clearLinkFilters"
          >
            Clear
          </button>
          <div class="text-sm text-gray-500 ml-auto">
            {{ store.linksPagination.count }} links
          </div>
          <button
            v-if="can(PERMISSIONS.addLink)"
            class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
            @click="openLinkForm()"
          >
            Add Product Link
          </button>
        </div>
        <p class="text-xs text-gray-400 mt-2">
          A link records the competitor product URL only. Saving never fetches a price —
          use Refresh to queue a fetch.
        </p>
      </div>

      <DataTable
        :columns="linkColumns"
        :data="store.links"
        :loading="store.linksLoading"
      >
        <template #product="{ row }">
          <span class="font-medium">{{ row.product.name }}</span>
        </template>
        <template #competitor="{ row }">
          <div>
            <p class="font-medium">{{ row.competitor.name }}</p>
            <p class="text-xs text-gray-400 truncate max-w-[130px]">{{ row.competitor.website }}</p>
          </div>
        </template>
        <template #url="{ row }">
          <a
            :href="row.url"
            target="_blank"
            rel="noopener noreferrer"
            class="text-xs text-primary-600 hover:underline break-all max-w-[280px] inline-block truncate align-middle"
            @click.stop
          >
            {{ row.url }}
          </a>
        </template>
        <template #latestPrice="{ row }">
          <PriceValue
            :price="row.latest_snapshot?.price ?? null"
            :currency="row.latest_snapshot?.currency ?? ''"
          />
        </template>
        <template #fetchStatus="{ row }">
          <FetchStatusBadge :status="row.latest_snapshot?.status ?? null" size="sm" />
        </template>
        <template #fetchedAt="{ row }">
          <span class="text-xs text-gray-500">{{ formatDate(row.latest_snapshot?.fetched_at) }}</span>
        </template>
        <template #is_active="{ row }">
          <StatusBadge :status="row.is_active ? 'ACTIVE' : 'INACTIVE'" size="sm" />
        </template>
        <template #actions="{ row }">
          <div class="flex items-center gap-2" @click.stop>
            <button
              v-if="can(PERMISSIONS.refreshPrices)"
              class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700 disabled:opacity-50"
              :disabled="store.refreshingLinkId === row.id"
              @click="requestRefresh(row)"
            >
              {{ store.refreshingLinkId === row.id ? 'Queueing…' : 'Refresh' }}
            </button>
            <button
              class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
              @click="openHistory(row)"
            >
              History
            </button>
            <button
              v-if="can(PERMISSIONS.changeLink)"
              class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
              @click="openLinkForm(row)"
            >
              Edit
            </button>
            <button
              v-if="can(PERMISSIONS.deleteLink)"
              class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
              @click="confirmDeleteLink = row"
            >
              Delete
            </button>
          </div>
        </template>
      </DataTable>

      <div v-if="store.linksPagination.count > store.linksPagination.pageSize" class="flex justify-center gap-2">
        <button
          :disabled="!store.linksPagination.hasPrevious"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="store.setLinkPage(store.linksPagination.page - 1)"
        >
          Previous
        </button>
        <span class="px-3 py-1">
          Page {{ store.linksPagination.page }} of {{ Math.ceil(store.linksPagination.count / store.linksPagination.pageSize) }}
        </span>
        <button
          :disabled="!store.linksPagination.hasNext"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="store.setLinkPage(store.linksPagination.page + 1)"
        >
          Next
        </button>
      </div>
    </template>

    <!-- ── Price comparison ────────────────────────────────────── -->
    <template v-else>
      <ErrorState
        v-if="insightStore.comparisonError"
        :message="insightStore.comparisonError"
        :retryable="false"
      />

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div class="flex flex-wrap items-end gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Product</label>
            <select
              v-model="comparisonProductId"
              class="w-72 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="" disabled>Select a product</option>
              <option v-for="option in store.productOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
          <button
            class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            :disabled="comparisonProductId === '' || insightStore.comparisonLoading"
            @click="loadComparison"
          >
            {{ insightStore.comparisonLoading ? 'Loading…' : 'Load comparison' }}
          </button>
          <p class="text-xs text-gray-400 ml-auto max-w-md">
            Deltas are computed by the API and shown exactly as returned. A missing price renders
            as — (never 0); stale or paused competitors read as exactly that.
          </p>
        </div>
      </div>

      <template v-if="insightStore.comparison">
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 flex flex-wrap items-center gap-6">
          <div>
            <p class="text-xs text-gray-500">Product</p>
            <p class="font-medium text-gray-900">{{ insightStore.comparison.productName }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500">Our price</p>
            <p class="text-lg font-semibold text-gray-900">
              <PriceValue :price="insightStore.comparison.ourPrice" />
            </p>
          </div>
          <div>
            <p class="text-xs text-gray-500">Linked competitors</p>
            <p class="text-lg font-semibold text-gray-900">{{ insightStore.comparison.competitors.length }}</p>
          </div>
        </div>

        <DataTable
          :columns="[
            { key: 'competitor', label: 'Competitor', width: '170px' },
            { key: 'price', label: 'Their price', width: '130px' },
            { key: 'regularPrice', label: 'Regular', width: '120px' },
            { key: 'delta', label: 'Delta', width: '110px' },
            { key: 'deltaPercent', label: 'Delta %', width: '110px' },
            { key: 'status', label: 'Fetch', width: '130px' },
            { key: 'fetchedAt', label: 'Fetched', width: '150px' },
            { key: 'actions', label: 'Actions', width: '190px' }
          ]"
          :data="insightStore.comparison.competitors"
          :loading="insightStore.comparisonLoading"
        >
          <template #competitor="{ row }">
            <div>
              <p class="font-medium">{{ row.competitorName }}</p>
              <a
                :href="row.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-xs text-primary-600 hover:underline truncate max-w-[150px] inline-block align-middle"
                @click.stop
              >
                {{ row.url }}
              </a>
            </div>
          </template>
          <template #price="{ row }">
            <PriceValue :price="row.price" :currency="row.currency" />
          </template>
          <template #regularPrice="{ row }">
            <PriceValue :price="row.regularPrice" :currency="row.currency" />
          </template>
          <template #delta="{ row }">
            <span class="font-medium" :class="deltaClass(row.delta)">
              <PriceValue :price="row.delta" />
            </span>
          </template>
          <template #deltaPercent="{ row }">
            <span class="font-medium" :class="deltaClass(row.deltaPercent)">
              <PriceValue :price="row.deltaPercent" />
              <template v-if="row.deltaPercent !== null">%</template>
            </span>
          </template>
          <template #status="{ row }">
            <div class="flex flex-col gap-1">
              <FetchStatusBadge :status="row.status" size="sm" />
              <span v-if="row.isStale" class="text-xs text-orange-600">Stale</span>
              <span v-if="row.isPaused" class="text-xs text-gray-500">Paused</span>
            </div>
          </template>
          <template #fetchedAt="{ row }">
            <span class="text-xs text-gray-500">{{ formatDate(row.fetchedAt) }}</span>
          </template>
          <template #actions="{ row }">
            <div class="flex items-center gap-2" @click.stop>
              <button
                v-if="can(PERMISSIONS.refreshPrices)"
                class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700 disabled:opacity-50"
                :disabled="store.refreshingLinkId === row.linkId"
                @click="requestRefresh({ id: row.linkId, competitor: { name: row.competitorName } })"
              >
                Refresh
              </button>
              <button
                class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
                @click="openHistory({ id: row.linkId, product: { name: insightStore.comparison?.productName ?? '' }, competitor: { name: row.competitorName } })"
              >
                History
              </button>
            </div>
          </template>
        </DataTable>
      </template>
    </template>

    <!-- ── Competitor form ─────────────────────────────────────── -->
    <FormModal
      :show="showCompetitorModal"
      :title="editingCompetitorId ? 'Edit Competitor' : 'Add Competitor'"
      @close="showCompetitorModal = false"
      @submit="submitCompetitorForm"
    >
      <div class="space-y-4">
        <FormInput v-model="competitorForm.name" label="Name" placeholder="Competitor shop name" />
        <FormInput v-model="competitorForm.website" label="Website" placeholder="https://competitor.example" />
        <FormSelect v-model="competitorForm.fetcherType" label="Fetcher" :options="fetcherOptions" />
        <FormInput
          v-model="competitorForm.priceSelector"
          label="Price selector (optional)"
          placeholder=".price-class — only used when generic extraction finds nothing"
        />
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input v-model="competitorForm.isActive" type="checkbox" class="rounded border-gray-300" />
          Active (links of inactive competitors are never fetched)
        </label>
        <p v-if="competitorFormError" class="text-sm text-red-600">{{ competitorFormError }}</p>
      </div>
    </FormModal>

    <!-- ── Link form ───────────────────────────────────────────── -->
    <FormModal
      :show="showLinkModal"
      :title="editingLinkId ? 'Edit Product Link' : 'Add Product Link'"
      size="lg"
      @close="showLinkModal = false"
      @submit="submitLinkForm"
    >
      <div class="space-y-4">
        <FormSelect
          v-model="linkForm.productId"
          label="Our product"
          :options="store.productOptions"
          placeholder="Select a product"
        />
        <FormSelect
          v-model="linkForm.competitorId"
          label="Competitor"
          :options="store.competitorOptions"
          placeholder="Select a competitor"
        />
        <FormInput v-model="linkForm.url" label="Competitor product URL" placeholder="https://competitor.example/product/123" />
        <p class="text-xs text-gray-400">
          Saving records this URL only — no price is fetched now. The background fetcher or the
          Refresh action collects the price later.
        </p>
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input v-model="linkForm.isActive" type="checkbox" class="rounded border-gray-300" />
          Active (only active links are fetched and compared)
        </label>
        <p v-if="linkFormError" class="text-sm text-red-600">{{ linkFormError }}</p>
      </div>
    </FormModal>

    <!-- ── Snapshot history ────────────────────────────────────── -->
    <PriceSnapshotHistoryModal
      :show="!!historyTarget"
      :link-label="historyTarget?.label ?? ''"
      :snapshots="insightStore.snapshots"
      :loading="insightStore.snapshotsLoading"
      :error="insightStore.snapshotsError"
      :has-next="insightStore.snapshotsState.hasNext"
      @close="closeHistory"
      @load-more="insightStore.loadMoreSnapshots()"
    />

    <!-- ── Confirms ────────────────────────────────────────────── -->
    <ConfirmModal
      :show="!!confirmDeleteCompetitor"
      title="Delete Competitor"
      :message="`Delete ${confirmDeleteCompetitor?.name}? Its product links become unreachable from the comparison.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDeleteCompetitor"
      @cancel="confirmDeleteCompetitor = null"
    />

    <ConfirmModal
      :show="!!confirmDeleteLink"
      title="Delete Product Link"
      :message="`Delete the link ${confirmDeleteLink?.product.name} vs ${confirmDeleteLink?.competitor.name}? Its fetched price history is kept in the audit trail.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDeleteLink"
      @cancel="confirmDeleteLink = null"
    />
  </div>
</template>
