<script setup lang="ts">
import { computed } from 'vue'
import {
  CATALOG_SORT_OPTIONS,
  DEFAULT_CATALOG_SORT,
  type CatalogQuery
} from '@/stores/products'

const props = defineProps<{
  query: CatalogQuery
  /** Category id → display name; unknown ids fall back to `Category #id`. */
  categoryNames?: Record<number, string>
}>()

const emit = defineEmits<{
  change: [patch: Partial<CatalogQuery>]
  clear: []
}>()

interface FilterChip {
  key: string
  label: string
  /** The patch that removes just this chip. */
  patch: Partial<CatalogQuery>
}

const chips = computed<FilterChip[]>(() => {
  const query = props.query
  const names = props.categoryNames ?? {}
  const list: FilterChip[] = []

  if (query.search !== '') {
    list.push({
      key: 'search',
      label: `Search: "${query.search}"`,
      patch: { search: '' }
    })
  }

  for (const id of [...query.categories].sort((a, b) => a - b)) {
    list.push({
      key: `category-${id}`,
      label: names[id] ?? `Category #${id}`,
      patch: { categories: query.categories.filter(value => value !== id) }
    })
  }

  for (const slug of Object.keys(query.attributes).sort()) {
    const values = [...query.attributes[slug]].sort().join(', ')
    list.push({
      key: `attr-${slug}`,
      label: `${slug}: ${values}`,
      patch: {
        attributes: Object.fromEntries(
          Object.entries(query.attributes).filter(([key]) => key !== slug)
        )
      }
    })
  }

  if (query.priceMin !== null || query.priceMax !== null) {
    const range = query.priceMin !== null && query.priceMax !== null
      ? `${query.priceMin} – ${query.priceMax}`
      : query.priceMin !== null
        ? `from ${query.priceMin}`
        : `up to ${query.priceMax}`
    list.push({
      key: 'price',
      label: `Price: ${range}`,
      patch: { priceMin: null, priceMax: null }
    })
  }

  if (query.onSale) {
    list.push({ key: 'on-sale', label: 'On Sale', patch: { onSale: false } })
  }

  if (query.sort !== DEFAULT_CATALOG_SORT) {
    const label = CATALOG_SORT_OPTIONS.find(option => option.value === query.sort)?.label ?? query.sort
    list.push({ key: 'sort', label: `Sort: ${label}`, patch: { sort: DEFAULT_CATALOG_SORT } })
  }

  return list
})

const remove = (chip: FilterChip) => {
  emit('change', chip.patch)
}
</script>

<template>
  <div v-if="chips.length > 0" class="flex flex-wrap items-center gap-2">
    <span class="text-xs font-semibold text-gray-400 uppercase tracking-wide">Filters</span>
    <span
      v-for="chip in chips"
      :key="chip.key"
      class="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-primary-50 text-primary-800 text-xs font-medium"
    >
      {{ chip.label }}
      <button
        type="button"
        class="p-0.5 rounded-full text-primary-500 hover:text-primary-800 hover:bg-primary-100"
        :aria-label="`Remove ${chip.label}`"
        @click="remove(chip)"
      >
        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </span>
    <button
      type="button"
      class="text-xs text-primary-700 hover:text-primary-800 font-medium underline-offset-2 hover:underline"
      @click="emit('clear')"
    >
      Clear all
    </button>
  </div>
</template>
