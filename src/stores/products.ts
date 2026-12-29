import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { LocationQuery } from 'vue-router'
import { productsApi, productVariantsApi } from '@/api/products'
import { categoriesApi } from '@/api/categories'
import type {
  ApiError,
  AttributeFacet,
  CatalogProductListParams,
  CategoryPriceRange,
  CategoryTreeNode,
  ProductCatalogExtras,
  ProductDetail,
  ProductImageSource,
  ProductList,
  ProductVariantList
} from '@/api/types'

interface StorefrontProductVariant {
  id: number
  color: string
  size: string | null
  price: number
  originalPrice: number | null
  stock: number
  sku: string
}

interface StorefrontProduct {
  id: number
  name: string
  slug: string
  description: string
  price: number
  originalPrice: number | null
  discountPercent: number | null
  discountEndsAt: string | null
  isOnSale: boolean
  /** Category slug (the backend slug when the payload carries one). */
  category: string
  categoryName: string
  /** Real category id when the payload carries one; `null` on slim rows. */
  categoryId: number | null
  brand: string | null
  warranty: string
  images: string[]
  // BEGIN issue#151 block — rendition URLs for responsive card images
  // (optional: slim rows and other domains may only carry plain URLs)
  /** Per-image renditions (`image_small`/`image_medium`) driving card srcsets. */
  imageSources?: ProductImageSource[]
  // END issue#151 block
  colors: string[] | null
  sizes: string[] | null
  stock: number
  outOfStock: boolean
  upcoming: boolean
  // BEGIN issue#175 block — upcoming/stock experience
  /**
   * The price must not be rendered. The backend hides an upcoming product's
   * price from storefront consumers entirely (`current_selling_price`/
   * `effective_price` arrive `null`), so the UI shows "Coming Soon" instead
   * of a fabricated price, and discount metadata is suppressed with it.
   */
  priceHidden: boolean
  // END issue#175 block
  featured: boolean
  rating: number
  reviewCount: number
  /**
   * Loaded on the product detail page only — list pages never fetch
   * variants per product (the N+1 is gone).
   */
  variants: StorefrontProductVariant[]
}

interface StorefrontCategory {
  id: number
  slug: string
  name: string
  icon: string
}

/**
 * Sort keys accepted by the products list's `ordering` param (the
 * backend's `ProductOrderingFilter`; unknown keys silently fall back to
 * the default there and are rejected by {@link parseCatalogSort} here).
 */
export type CatalogSort =
  | 'popularity'
  | 'price_low'
  | 'price_high'
  | 'rating'
  | 'latest'
  | 'name_asc'
  | 'name_desc'

/** The backend's own default order (`-view_count`). */
export const DEFAULT_CATALOG_SORT: CatalogSort = 'popularity'

/** Sort select options (value → label), most useful first. */
export const CATALOG_SORT_OPTIONS: Array<{ value: CatalogSort; label: string }> = [
  { value: 'popularity', label: 'Popularity' },
  { value: 'latest', label: 'Newest' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' }
]

/** Validates a raw `ordering` value; anything unknown is the default. */
export function parseCatalogSort(value: string | undefined | null): CatalogSort {
  return CATALOG_SORT_OPTIONS.some(option => option.value === value)
    ? (value as CatalogSort)
    : DEFAULT_CATALOG_SORT
}

/** The server-driven catalog query behind `/products`. */
export interface CatalogQuery {
  search: string
  /** Category ids; the backend matches each category plus its descendants. */
  categories: number[]
  /** Attribute slug → selected value slugs (`attr_<slug>` on the wire). */
  attributes: Record<string, string[]>
  priceMin: number | null
  priceMax: number | null
  onSale: boolean
  /** Server sort (`ordering`); the default stays out of the URL. */
  sort: CatalogSort
  page: number
  pageSize: number
}

export interface CatalogPagination {
  count: number
  totalPages: number
  currentPage: number
  pageSize: number
}

const CATEGORY_ICONS: Record<string, string> = {
  clothing: '👕',
  accessories: '👜',
  electronics: '🎧',
  footwear: '👟'
}

/** Number of catalog rows fetched per page. */
export const CATALOG_PAGE_SIZE = 12

/**
 * Stock figure for products whose variants are not loaded (list rows carry
 * no stock at all). Mirrors the cart's `UNKNOWN_STOCK` fallback so cards stay
 * addable instead of every row rendering as Sold Out; the real stock is
 * summed from variants on the product detail page.
 */
const UNKNOWN_STOCK = 999

export function defaultCatalogQuery(): CatalogQuery {
  return {
    search: '',
    categories: [],
    attributes: {},
    priceMin: null,
    priceMax: null,
    onSale: false,
    sort: DEFAULT_CATALOG_SORT,
    page: 1,
    pageSize: CATALOG_PAGE_SIZE
  }
}

function queryValues(raw: LocationQuery, key: string): string[] {
  const value = raw[key]
  const list = Array.isArray(value) ? value : value !== null && value !== undefined ? [value] : []
  return list.filter((item): item is string => typeof item === 'string' && item !== '')
}

function splitCsv(values: string[]): string[] {
  return values
    .flatMap(value => value.split(','))
    .map(value => value.trim())
    .filter(value => value !== '')
}

function toIntOrNull(value: string | undefined | null): number | null {
  if (value === undefined || value === null || value.trim() === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * Reads the URL query of `/products`. The keys mirror the API contract
 * (`search`, `categories`, `attr_<slug>`, `min_price`, `max_price`,
 * `on_sale`, `ordering`, `page`); the legacy `category=<slug>` key —
 * linked from the product page — is returned separately for id resolution.
 */
export function parseCatalogQuery(raw: LocationQuery): { query: CatalogQuery; legacyCategorySlug: string | null } {
  const query = defaultCatalogQuery()

  query.search = queryValues(raw, 'search')[0] ?? ''
  query.categories = splitCsv(queryValues(raw, 'categories'))
    .map(Number)
    .filter(id => Number.isInteger(id) && id > 0)

  const attributes: Record<string, string[]> = {}
  for (const key of Object.keys(raw)) {
    if (!key.startsWith('attr_')) continue
    const values = splitCsv(queryValues(raw, key))
    if (values.length > 0) attributes[key.slice('attr_'.length)] = values
  }
  query.attributes = attributes

  query.priceMin = toIntOrNull(queryValues(raw, 'min_price')[0])
  query.priceMax = toIntOrNull(queryValues(raw, 'max_price')[0])
  query.onSale = ['true', '1'].includes(queryValues(raw, 'on_sale')[0] ?? '')
  query.sort = parseCatalogSort(queryValues(raw, 'ordering')[0])

  const page = toIntOrNull(queryValues(raw, 'page')[0])
  query.page = page !== null && page >= 1 ? Math.floor(page) : 1

  return { query, legacyCategorySlug: queryValues(raw, 'category')[0] ?? null }
}

/** Serialises the catalog query back into URL params (stable key order). */
export function serializeCatalogQuery(query: CatalogQuery): LocationQuery {
  const out: LocationQuery = {}

  if (query.search) out.search = query.search
  if (query.categories.length > 0) {
    out.categories = [...query.categories].sort((a, b) => a - b).join(',')
  }
  for (const attributeSlug of Object.keys(query.attributes).sort()) {
    const values = query.attributes[attributeSlug]
    if (values.length > 0) out[`attr_${attributeSlug}`] = [...values].sort().join(',')
  }
  if (query.priceMin !== null) out.min_price = String(query.priceMin)
  if (query.priceMax !== null) out.max_price = String(query.priceMax)
  if (query.onSale) out.on_sale = 'true'
  if (query.sort !== DEFAULT_CATALOG_SORT) out.ordering = query.sort
  if (query.page > 1) out.page = String(query.page)

  return out
}

/** True when both queries serialise to the same URL params. */
export function catalogQueriesEqual(a: CatalogQuery, b: CatalogQuery): boolean {
  return JSON.stringify(serializeCatalogQuery(a)) === JSON.stringify(serializeCatalogQuery(b))
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim() !== '') return Number(value)
  return 0
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const parsed = toNumber(value)
  return Number.isFinite(parsed) ? parsed : null
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toVariant(
  variant: ProductVariantList,
  fallbackPrice: number,
  fallbackOriginalPrice: number | null
): StorefrontProductVariant {
  return {
    id: variant.id,
    color: variant.color || 'Default',
    size: variant.size,
    price: fallbackPrice,
    originalPrice: fallbackOriginalPrice,
    stock: variant.current_stock ?? 0,
    sku: variant.sku
  }
}

function firstImageUrl(value: unknown): string {
  if (typeof value === 'string' && value) return value
  if (value && typeof value === 'object') {
    const image = (value as { image?: unknown }).image
    if (typeof image === 'string' && image) return image
  }
  return ''
}

/** Real product images, in backend order; the placeholder only when there are none. */
function normalizeImages(product: ProductList | ProductDetail): string[] {
  const images: string[] = []

  const candidates: unknown[] = [product.default_image]
  if (Array.isArray(product.images)) candidates.push(...product.images)
  candidates.push(product.image)

  for (const candidate of candidates) {
    const url = firstImageUrl(candidate)
    if (url && !images.includes(url)) images.push(url)
  }

  return images.length > 0 ? images : ['/logo.png']
}

// ── Catalog quality filters and image loading (issue #151) ────
// BEGIN issue#151 cluster (mapApiProduct/normalizeImages region)

/** Rendition URLs of one embedded image entry (`image`/`image_small`/`image_medium`). */
function imageSourceOf(value: unknown): ProductImageSource | null {
  if (typeof value === 'string') {
    return value ? { url: value, small: null, medium: null, width: null, height: null, alt: null } : null
  }
  if (!value || typeof value !== 'object') return null

  const entry = value as Record<string, unknown>
  const url = typeof entry.image === 'string' ? entry.image : ''
  if (!url) return null

  return {
    url,
    small: typeof entry.image_small === 'string' && entry.image_small ? entry.image_small : null,
    medium: typeof entry.image_medium === 'string' && entry.image_medium ? entry.image_medium : null,
    width: typeof entry.width === 'number' ? entry.width : null,
    height: typeof entry.height === 'number' ? entry.height : null,
    alt: typeof entry.alt_text === 'string' && entry.alt_text ? entry.alt_text : null
  }
}

/**
 * The same candidates, order and de-duplication as `normalizeImages`, so
 * `imageSources[i]` is always the rendition set of `images[i]`; the
 * placeholder is included when the product has no image at all.
 */
function normalizeImageSources(product: ProductList | ProductDetail): ProductImageSource[] {
  const sources: ProductImageSource[] = []
  const seen = new Set<string>()

  const candidates: unknown[] = [product.default_image]
  if (Array.isArray(product.images)) candidates.push(...product.images)
  candidates.push(product.image)

  for (const candidate of candidates) {
    const source = imageSourceOf(candidate)
    if (source && !seen.has(source.url)) {
      seen.add(source.url)
      sources.push(source)
    }
  }

  return sources.length > 0
    ? sources
    : [{ url: '/logo.png', small: null, medium: null, width: null, height: null, alt: null }]
}
// END issue#151 cluster

function toBrandName(brand: ProductList['brand']): string | null {
  if (!brand) return null
  if (typeof brand === 'string') return brand
  return brand.name || null
}

/**
 * Maps one backend product into the storefront view model.
 *
 * `variants` is `null` on list pages (no per-product variant fetches) and
 * the variant array on the product detail page; availability then falls
 * back to the backend's `is_out_of_stock`/`is_upcoming` flags alone.
 */
function mapApiProduct(
  product: ProductList | ProductDetail,
  variants: ProductVariantList[] | null,
  featured = false
): StorefrontProduct {
  const extras = product as ProductList & ProductCatalogExtras
  const categoryRef = extras.categories?.[0] ?? null
  // The embedded ref wins the display name as well as the slug/id; the legacy
  // name string is only the fallback for rows without a ref.
  const categoryName = categoryRef?.name ||
    (typeof product.category === 'string' && product.category) || 'Uncategorized'
  const category = categoryRef?.slug || slugify(categoryName) || 'uncategorized'

  // issue #175 — upcoming price hiding. The backend keeps an upcoming
  // product's price for staff only: `current_selling_price`/`effective_price`
  // are serialized `null` to storefront consumers (verified on the
  // ProductList/ProductDetail schema), and the product cannot be added to
  // the cart or ordered. Never render a fabricated ৳0.00 for it — hide the
  // whole price block and any discount metadata with it.
  const upcoming = product.is_upcoming === true
  const priceHidden = upcoming

  // `current_selling_price` is the regular price; `price`/`effective_price` is
  // what the customer pays (lower only while a discount applies).
  const regularPrice = toNumber(product.current_selling_price ?? product.price)
  const paidPrice = toNumber(product.effective_price ?? product.price ?? product.current_selling_price)
  const isOnSale = !priceHidden && (typeof product.is_on_sale === 'boolean'
    ? product.is_on_sale
    : paidPrice > 0 && paidPrice < regularPrice)
  const price = priceHidden ? 0 : isOnSale ? paidPrice : regularPrice
  const originalPrice = isOnSale ? regularPrice : null
  const discountPercent = priceHidden
    ? null
    : product.discount_percent ?? (
      isOnSale && regularPrice > 0 ? Math.round((1 - price / regularPrice) * 100) : null
    )

  const variantsKnown = variants !== null
  const mappedVariants = (variants ?? []).map(variant => toVariant(variant, price, originalPrice))
  const colors = Array.from(
    new Set(
      mappedVariants
        .map(variant => variant.color)
        .filter(color => color && color !== 'Default')
    )
  )
  const sizes = Array.from(
    new Set(
      mappedVariants
        .map(variant => variant.size)
        .filter((size): size is string => Boolean(size))
    )
  )
  const stock = variantsKnown
    ? mappedVariants.reduce((sum, variant) => sum + Math.max(0, variant.stock), 0)
    : UNKNOWN_STOCK

  return {
    id: product.id,
    name: product.name,
    slug: product.slug?.trim() || slugify(product.name),
    description: product.description || product.short_description || '',
    price,
    originalPrice,
    discountPercent,
    discountEndsAt: priceHidden ? null : product.discount_ends_at || null,
    isOnSale,
    category,
    categoryName,
    categoryId: categoryRef?.id ?? null,
    brand: toBrandName(product.brand),
    warranty: product.warranty || '',
    images: normalizeImages(product),
    imageSources: normalizeImageSources(product),
    colors: colors.length ? colors : null,
    sizes: sizes.length ? sizes : null,
    stock,
    outOfStock: product.is_out_of_stock === true || (variantsKnown && stock <= 0),
    upcoming,
    priceHidden,
    featured,
    rating: typeof extras.average_rating === 'number' ? extras.average_rating : 0,
    reviewCount: typeof extras.total_reviews === 'number' ? extras.total_reviews : 0,
    variants: mappedVariants
  }
}

async function fetchAllVariantPages(productId: number): Promise<ProductVariantList[]> {
  const variants: ProductVariantList[] = []
  let page = 1
  const pageSize = 200

  while (true) {
    const response = await productVariantsApi.list({ product: productId, page, page_size: pageSize })
    variants.push(...response.results)
    if (!response.next) break
    page += 1
    if (page > 50) break
  }

  return variants
}

function mergePriceRanges(ranges: CategoryPriceRange[]): { min: number; max: number } | null {
  let min: number | null = null
  let max: number | null = null

  for (const range of ranges) {
    const rangeMin = toNumberOrNull(range.min_price)
    const rangeMax = toNumberOrNull(range.max_price)
    if (rangeMin !== null) min = min === null ? rangeMin : Math.min(min, rangeMin)
    if (rangeMax !== null) max = max === null ? rangeMax : Math.max(max, rangeMax)
  }

  return min !== null && max !== null && max >= min ? { min, max } : null
}

export const useProductStore = defineStore('products', () => {
  const query = ref<CatalogQuery>(defaultCatalogQuery())
  /** The current server page of catalog rows (no variants). */
  const products = ref<StorefrontProduct[]>([])
  /** Root categories for the home tiles and the filter tree. */
  const categories = ref<StorefrontCategory[]>([])
  const categoryRoots = ref<CategoryTreeNode[]>([])
  const categoryChildren = ref<Record<number, CategoryTreeNode[]>>({})
  const facets = ref<AttributeFacet[]>([])
  /** Price bounds of the selected categories (`price-range`), `null` when unbounded. */
  const priceBounds = ref<{ min: number; max: number } | null>(null)
  const pagination = ref<CatalogPagination>({
    count: 0,
    totalPages: 1,
    currentPage: 1,
    pageSize: CATALOG_PAGE_SIZE
  })
  /** Products fetched by id with their variants (the product detail page). */
  const details = ref<Record<number, StorefrontProduct>>({})
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)

  /** First rows of the home page's first-page fetch. */
  const featuredProducts = computed(() => {
    return products.value.filter(product => product.featured)
  })

  function catalogParams(): CatalogProductListParams {
    const current = query.value
    return {
      page: current.page,
      page_size: current.pageSize,
      search: current.search || undefined,
      categories: current.categories.length > 0 ? [...current.categories] : undefined,
      on_sale: current.onSale ? true : undefined,
      min_price: current.priceMin ?? undefined,
      max_price: current.priceMax ?? undefined,
      attributes: Object.keys(current.attributes).length > 0 ? current.attributes : undefined,
      ordering: current.sort
    }
  }

  /** Merges a query patch; anything but `page` resets to the first page. */
  function setQuery(patch: Partial<CatalogQuery>): void {
    query.value = {
      ...query.value,
      ...patch,
      page: patch.page ?? 1
    }
  }

  function resetQuery(): void {
    query.value = defaultCatalogQuery()
  }

  let catalogToken = 0

  /**
   * Loads the current server page, the disjunctive attribute facets and the
   * price bounds of the selected categories for the active query.
   */
  async function refreshCatalog(): Promise<void> {
    const token = ++catalogToken
    loading.value = true
    error.value = null

    try {
      const params = catalogParams()
      const [page, facetList] = await Promise.all([
        productsApi.list(params),
        productsApi.attributeFacets(params)
      ])
      if (token !== catalogToken) return

      products.value = page.results.map((row, index) => mapApiProduct(row, null, index < 4))
      pagination.value = {
        count: page.count,
        totalPages: page.total_pages ?? Math.max(1, Math.ceil(page.count / query.value.pageSize)),
        currentPage: page.current_page ?? query.value.page,
        pageSize: query.value.pageSize
      }
      facets.value = facetList
      loaded.value = true
    } catch (err) {
      if (token !== catalogToken) return
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch products'
      products.value = []
      facets.value = []
      pagination.value = {
        count: 0,
        totalPages: 1,
        currentPage: 1,
        pageSize: query.value.pageSize
      }
      loaded.value = false
    } finally {
      if (token === catalogToken) loading.value = false
    }

    await fetchPriceBounds()
  }

  /** Selling-price bounds of the selected categories (first one only is fine). */
  async function fetchPriceBounds(): Promise<void> {
    const categoryIds = query.value.categories
    if (categoryIds.length === 0) {
      priceBounds.value = null
      return
    }

    try {
      const ranges = await Promise.all(categoryIds.map(id => categoriesApi.priceRange(id)))
      priceBounds.value = mergePriceRanges(ranges)
    } catch {
      priceBounds.value = null
    }
  }

  /** First-page load kept for callers that just need "the catalog". */
  const fetchProducts = async (force = false): Promise<void> => {
    if (!force && (loaded.value || loading.value)) return
    await refreshCatalog()
  }

  /** Root categories for the filter tree and the home-page tiles. */
  async function fetchCategoryTree(): Promise<void> {
    try {
      const roots = await categoriesApi.roots()
      categoryRoots.value = roots
      categories.value = roots.map(root => ({
        id: root.id,
        slug: root.slug,
        name: root.name,
        icon: CATEGORY_ICONS[root.slug] || '📦'
      }))
    } catch {
      categoryRoots.value = []
      categories.value = []
    }
  }

  /** Direct children of one category (lazy expansion of the filter tree). */
  async function fetchCategoryChildren(categoryId: number): Promise<CategoryTreeNode[]> {
    const cached = categoryChildren.value[categoryId]
    if (cached) return cached

    try {
      const children = await categoriesApi.children({ ids: [categoryId] })
      categoryChildren.value = { ...categoryChildren.value, [categoryId]: children }
      return children
    } catch {
      return []
    }
  }

  /** Resolves the legacy `?category=<slug>` URL key to a category id. */
  async function resolveCategorySlug(slug: string): Promise<number | null> {
    const known = [...categoryRoots.value, ...Object.values(categoryChildren.value).flat()]
      .find(node => node.slug === slug)
    if (known) return known.id

    try {
      const category = await categoriesApi.getById(slug)
      return category.id
    } catch {
      return null
    }
  }

  /**
   * Fully loads one product (detail payload + variants) for the product
   * page; this is the only place variants are fetched per product.
   */
  const fetchProductById = async (id: string | number): Promise<StorefrontProduct | null> => {
    const productId = Number(id)
    if (Number.isNaN(productId)) return null

    const cached = details.value[productId]
    if (cached) return cached

    try {
      const detail = await productsApi.getById(productId)
      const variants = await fetchAllVariantPages(productId)
      const mapped = mapApiProduct(detail, variants)
      details.value = { ...details.value, [productId]: mapped }
      return mapped
    } catch {
      // The detail call failed; fall back to a loaded catalog row if any.
      if (!loaded.value) await refreshCatalog()
      return products.value.find(product => product.id === productId) ?? null
    }
  }

  /**
   * A fully loaded product (with variants) when one is cached — list rows
   * carry no variants, so they are not returned to the product page.
   */
  const getProductById = (id: string | number): StorefrontProduct | undefined => {
    const productId = Number(id)
    if (Number.isNaN(productId)) return undefined
    return details.value[productId] ??
      products.value.find(product => product.id === productId && product.variants.length > 0)
  }

  return {
    query,
    products,
    categories,
    categoryRoots,
    categoryChildren,
    facets,
    priceBounds,
    pagination,
    loading,
    loaded,
    error,
    featuredProducts,
    setQuery,
    resetQuery,
    refreshCatalog,
    fetchProducts,
    fetchCategoryTree,
    fetchCategoryChildren,
    resolveCategorySlug,
    fetchProductById,
    getProductById
  }
})
