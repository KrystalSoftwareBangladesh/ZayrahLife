import { defineStore } from 'pinia'
import { ref } from 'vue'
import { bannersApi } from '@/api/banners'
import { campaignsApi } from '@/api/campaigns'
import { productsApi } from '@/api/products'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ApiError,
  BannerDisplay,
  CampaignPublicDetail,
  CampaignPublicSummary,
  ProductList
} from '@/api/types'

/**
 * A campaign product shaped for `ProductCard`. The campaign endpoints carry no
 * variant rows, so colors/sizes are unknown and `stock` uses the same
 * "unknown but available" sentinel as `src/stores/cart.ts` (the products of a
 * live campaign are in stock by contract).
 */
export interface CampaignProduct {
  id: number
  name: string
  slug: string
  price: number
  originalPrice: number | null
  discountPercent: number | null
  discountEndsAt: string | null
  isOnSale: boolean
  category: string
  categoryName: string
  brand: string | null
  warranty: string
  images: string[]
  colors: string[] | null
  sizes: string[] | null
  stock: number
  outOfStock: boolean
  upcoming: boolean
  rating: number
  reviewCount: number
  variants: never[]
}

const UNKNOWN_STOCK = 999

function toNumber(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim() !== '') return Number(value)
  return 0
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function firstImageUrl(value: unknown): string {
  if (typeof value === 'string' && value) return value
  if (value && typeof value === 'object') {
    const image = (value as { image?: unknown }).image
    if (typeof image === 'string' && image) return image
  }
  return ''
}

function normalizeImages(product: ProductList): string[] {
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

function toBrandName(brand: ProductList['brand']): string | null {
  if (!brand) return null
  if (typeof brand === 'string') return brand
  return brand.name || null
}

function mapCampaignProduct(product: ProductList): CampaignProduct {
  const categoryName = product.category || 'Uncategorized'
  const regularPrice = toNumber(product.current_selling_price ?? product.price)
  const paidPrice = toNumber(product.effective_price ?? product.price ?? product.current_selling_price)
  const isOnSale = typeof product.is_on_sale === 'boolean'
    ? product.is_on_sale
    : paidPrice > 0 && paidPrice < regularPrice
  const price = isOnSale ? paidPrice : regularPrice
  const outOfStock = product.is_out_of_stock === true

  return {
    id: product.id,
    name: product.name,
    slug: product.slug?.trim() || slugify(product.name),
    price,
    originalPrice: isOnSale ? regularPrice : null,
    discountPercent: product.discount_percent ?? (
      isOnSale && regularPrice > 0 ? Math.round((1 - price / regularPrice) * 100) : null
    ),
    discountEndsAt: product.discount_ends_at || null,
    isOnSale,
    category: slugify(categoryName) || 'uncategorized',
    categoryName,
    brand: toBrandName(product.brand),
    warranty: product.warranty || '',
    images: normalizeImages(product),
    colors: null,
    sizes: null,
    stock: outOfStock ? 0 : UNKNOWN_STOCK,
    outOfStock,
    upcoming: product.is_upcoming === true,
    rating: 0,
    reviewCount: 0,
    variants: []
  }
}

export const useCampaignsStore = defineStore('campaigns', () => {
  const liveCampaigns = ref<CampaignPublicSummary[]>([])
  const liveLoading = ref(false)
  const liveError = ref<string | null>(null)

  const current = ref<CampaignPublicDetail | null>(null)
  const products = ref<CampaignProduct[]>([])
  /** The landing's linked banners, resolved from `banner_ids` in link order. */
  const banners = ref<BannerDisplay[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  /** A closed, cancelled or unknown campaign answers 404 on the public endpoint. */
  const notFound = ref(false)

  async function fetchLiveCampaigns(): Promise<void> {
    if (liveLoading.value) return
    liveLoading.value = true
    liveError.value = null
    try {
      liveCampaigns.value = await campaignsApi.listLive()
    } catch (err) {
      liveError.value = formatApiError(err, 'Failed to load live campaigns')
      liveCampaigns.value = []
    } finally {
      liveLoading.value = false
    }
  }

  async function fetchCampaignProducts(slug: string): Promise<void> {
    const rows: ProductList[] = []
    let page = 1
    while (page <= 50) {
      const response = await productsApi.list({ campaign: slug, page, page_size: 100 })
      rows.push(...(response.results ?? []))
      if (!response.next) break
      page += 1
    }
    products.value = rows.map(mapCampaignProduct)
  }

  async function fetchCampaign(slug: string): Promise<void> {
    loading.value = true
    error.value = null
    notFound.value = false
    current.value = null
    products.value = []

    try {
      current.value = await campaignsApi.getPublic(slug)
    } catch (err) {
      const apiError = err as ApiError
      if (apiError.status === 404) {
        notFound.value = true
      } else {
        error.value = formatApiError(err, 'Failed to load the campaign')
      }
      loading.value = false
      return
    }

    // The product grid comes from the server catalog query; the landing's
    // banner imagery resolves the linked `banner_ids`. A banner problem only
    // costs the imagery, so it never flips the page into its error state.
    const [productProblem, bannerRows] = await Promise.all([
      fetchCampaignProducts(slug).then(
        () => null,
        (err: unknown) => formatApiError(err, 'Failed to load the campaign products')
      ),
      bannersApi.listDisplayByIds(current.value?.banner_ids ?? []).catch(() => [])
    ])
    banners.value = bannerRows
    if (productProblem) error.value = productProblem
    loading.value = false
  }

  function resetCurrent(): void {
    current.value = null
    products.value = []
    banners.value = []
    error.value = null
    notFound.value = false
    loading.value = false
  }

  return {
    liveCampaigns,
    liveLoading,
    liveError,
    fetchLiveCampaigns,
    current,
    products,
    banners,
    loading,
    error,
    notFound,
    fetchCampaign,
    resetCurrent
  }
})
