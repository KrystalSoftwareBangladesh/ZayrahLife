<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import BaseInput from '@/components/common/BaseInput.vue'
import ProductCategoryNode from '@/components/product/ProductCategoryNode.vue'
import type { AttributeFacet, CategoryTreeNode } from '@/api/types'
import type { CatalogQuery } from '@/stores/products'

const SEARCH_DEBOUNCE_MS = 300

const props = withDefaults(defineProps<{
  query: CatalogQuery
  facets: AttributeFacet[]
  roots: CategoryTreeNode[]
  childrenMap: Record<number, CategoryTreeNode[]>
  /** Price bounds of the selected categories; `null` when unbounded. */
  priceBounds?: { min: number; max: number } | null
  loading?: boolean
}>(), {
  priceBounds: null,
  loading: false
})

const emit = defineEmits<{
  change: [patch: Partial<CatalogQuery>]
  'load-children': [id: number]
}>()

const searchText = ref(props.query.search)
const priceMinText = ref(props.query.priceMin === null ? '' : String(props.query.priceMin))
const priceMaxText = ref(props.query.priceMax === null ? '' : String(props.query.priceMax))
const expandedIds = ref<number[]>([])

let searchTimer: ReturnType<typeof setTimeout> | undefined

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

// URL/store changes flow back into the local inputs (e.g. Clear All).
watch(() => props.query.search, value => {
  searchText.value = value
})
watch(() => props.query.priceMin, value => {
  priceMinText.value = value === null ? '' : String(value)
})
watch(() => props.query.priceMax, value => {
  priceMaxText.value = value === null ? '' : String(value)
})

// The search box is debounced before it changes the query.
watch(searchText, value => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    const trimmed = value.trim()
    if (trimmed !== props.query.search) emit('change', { search: trimmed })
  }, SEARCH_DEBOUNCE_MS)
})

const hasActiveFilters = () =>
  props.query.search !== '' ||
  props.query.categories.length > 0 ||
  Object.keys(props.query.attributes).length > 0 ||
  props.query.priceMin !== null ||
  props.query.priceMax !== null ||
  props.query.onSale

const clearAll = () => {
  searchText.value = ''
  priceMinText.value = ''
  priceMaxText.value = ''
  emit('change', {
    search: '',
    categories: [],
    attributes: {},
    priceMin: null,
    priceMax: null,
    onSale: false
  })
}

const isCategorySelected = (id: number) => props.query.categories.includes(id)

const toggleCategory = (id: number) => {
  const next = isCategorySelected(id)
    ? props.query.categories.filter(categoryId => categoryId !== id)
    : [...props.query.categories, id]
  emit('change', { categories: next })
}

const isExpanded = (id: number) => expandedIds.value.includes(id)

const toggleExpand = (node: CategoryTreeNode) => {
  expandedIds.value = isExpanded(node.id)
    ? expandedIds.value.filter(id => id !== node.id)
    : [...expandedIds.value, node.id]
  if (node.has_children && !props.childrenMap[node.id]) {
    emit('load-children', node.id)
  }
}

const isValueSelected = (attributeSlug: string, valueSlug: string) =>
  (props.query.attributes[attributeSlug] ?? []).includes(valueSlug)

const toggleAttributeValue = (attributeSlug: string, valueSlug: string) => {
  const current = props.query.attributes[attributeSlug] ?? []
  const nextValues = isValueSelected(attributeSlug, valueSlug)
    ? current.filter(slug => slug !== valueSlug)
    : [...current, valueSlug]
  const nextAttributes = { ...props.query.attributes }
  if (nextValues.length > 0) {
    nextAttributes[attributeSlug] = nextValues
  } else {
    delete nextAttributes[attributeSlug]
  }
  emit('change', { attributes: nextAttributes })
}

const parsePrice = (value: string): number | null => {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

const applyPrice = () => {
  let min = parsePrice(priceMinText.value)
  let max = parsePrice(priceMaxText.value)

  const bounds = props.priceBounds
  if (bounds) {
    if (min !== null) min = Math.min(Math.max(min, bounds.min), bounds.max)
    if (max !== null) max = Math.min(Math.max(max, bounds.min), bounds.max)
    priceMinText.value = min === null ? '' : String(min)
    priceMaxText.value = max === null ? '' : String(max)
  }

  if (min !== null && max !== null && min > max) {
    ;[min, max] = [max, min]
    priceMinText.value = String(min)
    priceMaxText.value = String(max)
  }

  if (min !== props.query.priceMin || max !== props.query.priceMax) {
    emit('change', { priceMin: min, priceMax: max })
  }
}

const formatPrice = (value: number) => value.toLocaleString()
</script>

<template>
  <div class="bg-white rounded-xl p-6 shadow-sm sticky top-24">
    <div class="flex items-center justify-between mb-4">
      <h3 class="font-semibold text-gray-900">Filters</h3>
      <button
        v-if="hasActiveFilters()"
        type="button"
        class="text-sm text-primary-600 hover:text-primary-700"
        @click="clearAll"
      >
        Clear All
      </button>
    </div>

    <div class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-3">Search</h4>
      <BaseInput v-model="searchText" type="search" placeholder="Search products..." />
    </div>

    <div class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-3">Categories</h4>
      <div v-if="roots.length > 0" class="space-y-1">
        <ProductCategoryNode
          v-for="node in roots"
          :key="node.id"
          :node="node"
          :selected-ids="query.categories"
          :expanded-ids="expandedIds"
          :children-map="childrenMap"
          @toggle="toggleCategory"
          @expand="toggleExpand"
        />
      </div>
      <p v-else class="text-sm text-gray-400">No categories available.</p>
    </div>

    <div v-for="facet in facets" :key="facet.id" class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-3">
        {{ facet.name }}
        <span v-if="facet.unit" class="text-gray-400 font-normal">({{ facet.unit }})</span>
      </h4>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="value in facet.values"
          :key="value.id"
          type="button"
          :disabled="value.count === 0 && !isValueSelected(facet.slug, value.slug)"
          :class="[
            'px-3 py-1.5 rounded-full text-xs font-medium transition-colors',
            isValueSelected(facet.slug, value.slug)
              ? 'bg-primary-700 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200',
            value.count === 0 && !isValueSelected(facet.slug, value.slug)
              ? 'opacity-50 cursor-not-allowed'
              : ''
          ]"
          @click="toggleAttributeValue(facet.slug, value.slug)"
        >
          {{ value.value }}
          <span class="text-xs opacity-75">({{ value.count }})</span>
        </button>
      </div>
    </div>

    <div class="mb-6">
      <h4 class="text-sm font-medium text-gray-700 mb-3">Price Range</h4>
      <div class="flex items-center gap-2">
        <BaseInput v-model="priceMinText" type="number" placeholder="Min" @change="applyPrice" />
        <span class="text-gray-400">-</span>
        <BaseInput v-model="priceMaxText" type="number" placeholder="Max" @change="applyPrice" />
      </div>
      <p v-if="priceBounds" class="mt-2 text-xs text-gray-500">
        ৳{{ formatPrice(priceBounds.min) }} – ৳{{ formatPrice(priceBounds.max) }} in this category
      </p>
    </div>

    <div>
      <label class="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          :checked="query.onSale"
          class="rounded border-gray-300 text-primary-700 focus:ring-primary-500"
          @change="emit('change', { onSale: !query.onSale })"
        />
        On sale only
      </label>
    </div>

    <p v-if="loading" class="mt-4 text-xs text-gray-400">Updating results…</p>
  </div>
</template>
