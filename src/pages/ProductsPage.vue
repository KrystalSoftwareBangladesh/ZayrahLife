<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  useProductStore,
  parseCatalogQuery,
  serializeCatalogQuery
} from '@/stores/products'
import {
  applyPageSeo,
  resetPageSeo,
  breadcrumbJsonLd,
  productItemListJsonLd,
  setJsonLd,
  resetJsonLd
} from '@/utils/seo'
import ProductCard from '@/components/product/ProductCard.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import ProductFilterPanel from '@/components/product/ProductFilterPanel.vue'
import ProductPagination from '@/components/product/ProductPagination.vue'
// ── Search & discovery (issue #157) — sort + active-filter chips ─
import SortSelect from '@/components/search/SortSelect.vue'
import FilterChips from '@/components/search/FilterChips.vue'
// ── End search & discovery (issue #157) ─────────────────────────

const route = useRoute()
const router = useRouter()
const productStore = useProductStore()

const products = computed(() => productStore.products)
const pagination = computed(() => productStore.pagination)
const facets = computed(() => productStore.facets)
const priceBounds = computed(() => productStore.priceBounds)
const loading = computed(() => productStore.loading)
const error = computed(() => productStore.error)
const hasRows = computed(() => products.value.length > 0)

// The URL is the single source of truth: UI changes replace the query, and
// this watcher turns any query (typed, reloaded or linked) into a server fetch.
const applyRouteQuery = async (rawQuery) => {
  const { query, legacyCategorySlug } = parseCatalogQuery(rawQuery)

  if (legacyCategorySlug) {
    // Old `?category=<slug>` links are normalised to the contract form.
    const categoryId = await productStore.resolveCategorySlug(legacyCategorySlug)
    if (categoryId && !query.categories.includes(categoryId)) {
      query.categories.push(categoryId)
    }
    router.replace({ name: 'products', query: serializeCatalogQuery(query) })
    return
  }

  productStore.setQuery(query)
  await productStore.refreshCatalog()
}

onMounted(() => {
  applyCatalogSeo()
  void productStore.fetchCategoryTree()
  void applyRouteQuery(route.query)
})

onBeforeUnmount(() => {
  resetPageSeo()
  resetJsonLd()
})

watch(() => route.query, (rawQuery) => {
  void applyRouteQuery(rawQuery)
})

const applyFilter = (patch) => {
  const next = { ...productStore.query, ...patch }
  if (!Object.prototype.hasOwnProperty.call(patch, 'page')) next.page = 1
  router.replace({ name: 'products', query: serializeCatalogQuery(next) })
}

const clearFilters = () => {
  applyFilter({
    search: '',
    categories: [],
    attributes: {},
    priceMin: null,
    priceMax: null,
    onSale: false
  })
}

// ── Search & discovery (issue #157) — sort + active-filter chips ─
/** Category id → name for the chips (loaded tree nodes only). */
const categoryNames = computed(() => {
  const names = {}
  const nodes = [
    ...productStore.categoryRoots,
    ...Object.values(productStore.categoryChildren).flat()
  ]
  for (const node of nodes) names[node.id] = node.name
  return names
})

const setSort = (sort) => {
  applyFilter({ sort })
}
// ── End search & discovery (issue #157) ─────────────────────────

const goToPage = (page) => {
  applyFilter({ page })
}

const loadChildren = (categoryId) => {
  void productStore.fetchCategoryChildren(categoryId)
}

const retry = () => {
  void productStore.refreshCatalog()
}

// ── SEO suite (issue #155) — catalog meta + JSON-LD ─────────────
const siteOrigin = window.location.origin

const absoluteUrl = (path) =>
  path.startsWith('http') ? path : `${siteOrigin}${path.startsWith('/') ? '' : '/'}${path}`

const applyCatalogSeo = () => {
  const search = productStore.query.search.trim()
  applyPageSeo({
    title: search ? `Search: ${search} | ZayrahLife` : 'Products | ZayrahLife',
    description: search
      ? `Products matching "${search}" in the ZayrahLife catalog.`
      : 'Browse the complete ZayrahLife collection.'
  })

  setJsonLd('breadcrumb', breadcrumbJsonLd([
    { name: 'Home', url: absoluteUrl('/') },
    { name: 'Products', url: absoluteUrl('/products') }
  ]))

  setJsonLd('product-list', productItemListJsonLd(products.value.map(product => ({
    name: product.name,
    url: absoluteUrl(`/products/${product.slug}`),
    image: product.images.length > 0 ? absoluteUrl(product.images[0]) : null,
    price: product.price
  }))))
}

watch(products, applyCatalogSeo)
watch(() => productStore.query.search, applyCatalogSeo)
// ── End SEO suite (issue #155) ──────────────────────────────────
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-gray-900 mb-2">All Products</h1>
      <p class="text-gray-500">Browse our complete collection</p>
    </div>

    <div class="flex flex-col lg:flex-row gap-8">
      <aside class="lg:w-64 flex-shrink-0">
        <ProductFilterPanel
          :query="productStore.query"
          :facets="facets"
          :roots="productStore.categoryRoots"
          :children-map="productStore.categoryChildren"
          :price-bounds="priceBounds"
          :loading="loading"
          @change="applyFilter"
          @load-children="loadChildren"
        />
      </aside>

      <main class="flex-1">
        <!-- ── Search & discovery (issue #157) ────────────────── -->
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <SortSelect :model-value="productStore.query.sort" @update:model-value="setSort" />
          <p class="text-sm text-gray-500">
            {{ pagination.count }} {{ pagination.count === 1 ? 'product' : 'products' }}
          </p>
        </div>
        <FilterChips
          class="mb-6"
          :query="productStore.query"
          :category-names="categoryNames"
          @change="applyFilter"
          @clear="clearFilters"
        />
        <!-- ── End search & discovery (issue #157) ───────────── -->

        <div v-if="error && !hasRows" class="text-center py-16">
          <p class="text-gray-500 mb-4">{{ error }}</p>
          <BaseButton variant="outline" @click="retry">Try Again</BaseButton>
        </div>

        <div v-else-if="loading && !hasRows" class="text-center py-16">
          <p class="text-gray-500">Loading products…</p>
        </div>

        <div
          v-else-if="hasRows"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 transition-opacity"
          :class="{ 'opacity-60': loading }"
        >
          <ProductCard
            v-for="product in products"
            :key="product.id"
            :product="product"
          />
        </div>

        <div v-else class="text-center py-16">
          <p class="text-gray-500 mb-4">No products found matching your filters.</p>
          <BaseButton variant="outline" @click="clearFilters">Clear Filters</BaseButton>
        </div>

        <ProductPagination
          :pagination="pagination"
          :loading="loading"
          @change="goToPage"
        />
      </main>
    </div>
  </div>
</template>
