<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { productsApi } from '@/api/products'
import {
  clearRecentSearches,
  forgetRecentSearch,
  loadRecentSearches,
  recordRecentSearch
} from './recentSearches'

/** One live suggestion row from the products list (`search` matches name). */
interface Suggestion {
  id: number
  name: string
  price: number | null
}

interface SearchRow {
  kind: 'recent' | 'suggestion' | 'all'
  label: string
  term: string
  id?: number
}

const SUGGESTION_COUNT = 5
const DEBOUNCE_MS = 250

const router = useRouter()

const rootEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const searchText = ref('')
const open = ref(false)
const suggestions = ref<Suggestion[]>([])
const searching = ref(false)
const recent = ref<string[]>(loadRecentSearches())
const activeIndex = ref(-1)

let debounceTimer: ReturnType<typeof setTimeout> | undefined
let fetchToken = 0

const term = computed(() => searchText.value.trim())

const rows = computed<SearchRow[]>(() => {
  if (term.value === '') {
    return recent.value.map((item): SearchRow => ({ kind: 'recent', label: item, term: item }))
  }
  return [
    ...suggestions.value.map((item): SearchRow => ({
      kind: 'suggestion',
      label: item.name,
      term: term.value,
      id: item.id
    })),
    { kind: 'all', label: `See all results for "${term.value}"`, term: term.value }
  ]
})

const showPanel = computed(() => open.value && rows.value.length > 0)

const toPrice = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

const loadSuggestions = (value: string) => {
  const token = ++fetchToken
  if (value === '') {
    suggestions.value = []
    searching.value = false
    return
  }

  searching.value = true
  void productsApi
    .list({ search: value, page: 1, page_size: SUGGESTION_COUNT })
    .then(response => {
      if (token !== fetchToken) return
      suggestions.value = (response.results ?? []).map(row => ({
        id: row.id,
        name: row.name,
        price: toPrice(row.effective_price ?? row.current_selling_price ?? row.price)
      }))
    })
    .catch(() => {
      if (token !== fetchToken) return
      suggestions.value = []
    })
    .finally(() => {
      if (token === fetchToken) searching.value = false
    })
}

watch(searchText, value => {
  activeIndex.value = -1
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => loadSuggestions(value.trim()), DEBOUNCE_MS)
})

const handlePointerDown = (event: Event) => {
  if (rootEl.value && !rootEl.value.contains(event.target as Node)) {
    open.value = false
    activeIndex.value = -1
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handlePointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handlePointerDown)
  if (debounceTimer) clearTimeout(debounceTimer)
})

const submitSearch = (value: string) => {
  const cleaned = value.trim()
  if (cleaned === '') return
  recent.value = recordRecentSearch(cleaned)
  open.value = false
  activeIndex.value = -1
  void router.push({ name: 'products', query: { search: cleaned } })
}

const activateRow = (row: SearchRow) => {
  if (row.kind === 'suggestion' && row.id !== undefined) {
    recent.value = recordRecentSearch(row.term)
    open.value = false
    activeIndex.value = -1
    void router.push({ name: 'product-detail', params: { id: row.id } })
    return
  }
  submitSearch(row.term)
}

const handleKeydown = (event: Event) => {
  // `KeyboardEvent` is not in the lint globals allowlist; the key is read
  // through a structural cast instead.
  const { key } = event as Event & { key: string }

  if (key === 'Escape') {
    open.value = false
    activeIndex.value = -1
    return
  }
  if (!showPanel.value) return

  if (key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % rows.value.length
  } else if (key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = activeIndex.value <= 0 ? rows.value.length - 1 : activeIndex.value - 1
  } else if (key === 'Enter') {
    const row = rows.value[activeIndex.value]
    if (row) {
      event.preventDefault()
      activateRow(row)
    }
  }
}

const clearInput = () => {
  searchText.value = ''
  suggestions.value = []
  inputEl.value?.focus()
}

const forgetTerm = (value: string) => {
  recent.value = forgetRecentSearch(value)
}

const clearAllRecent = () => {
  clearRecentSearches()
  recent.value = []
}
</script>

<template>
  <div ref="rootEl" class="relative w-full">
    <form
      role="search"
      class="relative"
      @submit.prevent="submitSearch(searchText)"
    >
      <input
        ref="inputEl"
        v-model="searchText"
        type="search"
        autocomplete="off"
        placeholder="Search products..."
        aria-label="Search products"
        class="w-full pl-10 pr-9 py-2 text-sm border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        @focus="open = true"
        @keydown="handleKeydown"
      />
      <svg
        class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
        />
      </svg>
      <button
        v-if="searchText !== ''"
        type="button"
        class="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
        aria-label="Clear search"
        @click="clearInput"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </form>

    <Transition name="search-panel">
      <div
        v-if="showPanel"
        class="absolute z-50 mt-2 w-full bg-white rounded-lg shadow-lg border border-gray-200 py-2 max-h-80 overflow-y-auto"
      >
        <div
          v-if="term === '' && recent.length > 0"
          class="flex items-center justify-between px-4 pb-1"
        >
          <span class="text-xs font-semibold text-gray-400 uppercase tracking-wide">Recent searches</span>
          <button
            type="button"
            class="text-xs text-primary-700 hover:text-primary-800"
            @click="clearAllRecent"
          >
            Clear
          </button>
        </div>

        <button
          v-for="(row, index) in rows"
          :key="`${row.kind}-${row.label}`"
          type="button"
          class="w-full flex items-center gap-3 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
          :class="{ 'bg-primary-50': index === activeIndex }"
          @mouseenter="activeIndex = index"
          @mousedown.prevent="activateRow(row)"
        >
          <svg
            v-if="row.kind === 'recent'"
            class="w-4 h-4 text-gray-400 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <svg
            v-else-if="row.kind === 'suggestion'"
            class="w-4 h-4 text-gray-400 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <span class="flex-1 truncate">{{ row.label }}</span>
          <button
            v-if="row.kind === 'recent'"
            type="button"
            class="p-1 text-gray-300 hover:text-gray-500"
            aria-label="Forget this search"
            @mousedown.prevent.stop="forgetTerm(row.term)"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </button>

        <p v-if="term !== '' && searching" class="px-4 py-2 text-xs text-gray-400">
          Searching…
        </p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.search-panel-enter-active,
.search-panel-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.search-panel-enter-from,
.search-panel-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
