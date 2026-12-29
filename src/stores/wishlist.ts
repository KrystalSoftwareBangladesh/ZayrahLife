import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { wishlistApi } from '@/api/wishlist'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { formatApiError } from '@/utils/apiErrors'
import type { ProductList, WishlistItem } from '@/api/types'

/** Product fields rendered by `ProductCard` on `/wishlist`. */
export interface WishlistCardProduct {
  id: number
  name: string
  images: string[]
  price: number
  /** Filled while the line is on sale, like the product cards. */
  originalPrice: number | null
  discountPercent: number | null
  categoryName: string
  stock: number
  outOfStock: boolean
  upcoming: boolean
}

/** Fallback when the payload carries no stock figure (mirrors the catalog). */
const UNKNOWN_STOCK = 999
const PAGE_SIZE = 100

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function firstImageUrl(candidate: unknown): string | null {
  if (typeof candidate === 'string') return candidate || null
  if (candidate && typeof candidate === 'object') {
    const image = (candidate as { image?: unknown }).image
    if (typeof image === 'string' && image) return image
  }
  return null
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

/** Maps an embedded `ProductList` row to the card shape (same pricing rules). */
export function toWishlistCardProduct(product: ProductList): WishlistCardProduct {
  const regularPrice = toNumber(product.current_selling_price ?? product.price)
  const paidPrice = toNumber(product.effective_price ?? product.price ?? product.current_selling_price)
  const isOnSale = typeof product.is_on_sale === 'boolean'
    ? product.is_on_sale
    : paidPrice > 0 && paidPrice < regularPrice

  return {
    id: product.id,
    name: product.name,
    images: normalizeImages(product),
    price: isOnSale ? paidPrice : regularPrice,
    originalPrice: isOnSale ? regularPrice : null,
    discountPercent: product.discount_percent ?? null,
    categoryName: product.category || 'Uncategorized',
    stock: product.is_out_of_stock === true ? 0 : UNKNOWN_STOCK,
    outOfStock: product.is_out_of_stock === true,
    upcoming: product.is_upcoming === true
  }
}

/**
 * The signed-in customer's wishlist. The server list is the source of truth:
 * rows are loaded once per session and kept in sync with the heart toggles.
 * Guests carry no wishlist — the toggle points them at sign-in.
 */
export const useWishlistStore = defineStore('wishlist', () => {
  const items = ref<WishlistItem[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)
  /** Product id with a toggle in flight, for the heart spinner. */
  const toggling = ref<number | null>(null)
  /** Wishlist row id with a move-to-cart in flight (issue #134). */
  const moving = ref<number | null>(null)
  const authStore = useAuthStore()
  const cartStore = useCartStore()

  const productIds = computed(() => new Set(items.value.map(item => item.product.id)))

  /** Header badge (issue #134): how many rows the wishlist holds. */
  const count = computed(() => items.value.length)

  /** Card-shaped rows for `/wishlist` (and anywhere a ProductCard renders). */
  const cards = computed(() =>
    items.value.map(item => ({ item: item, product: toWishlistCardProduct(item.product) }))
  )

  function isWishlisted(productId: number): boolean {
    return productIds.value.has(productId)
  }

  /** Loads every wishlist page (the default page size is 10 rows). */
  async function load(): Promise<void> {
    if (!authStore.isAuthenticated) return

    loading.value = true
    error.value = null
    try {
      const rows: WishlistItem[] = []
      let page = 1
      for (;;) {
        const response = await wishlistApi.list({ page, page_size: PAGE_SIZE })
        rows.push(...(response.results ?? []))
        if (!response.next || rows.length >= (response.count ?? rows.length) || page >= 50) break
        page += 1
      }
      items.value = rows
      loaded.value = true
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load your wishlist')
    } finally {
      loading.value = false
    }
  }

  /** Loads the wishlist at most once per session (called by the heart UIs). */
  async function ensureLoaded(): Promise<void> {
    if (!authStore.isAuthenticated || loaded.value || loading.value) return
    await load()
  }

  /**
   * Adds a product when it is not on the wishlist yet, removes its row when
   * it is. Guests are told to sign in first.
   */
  async function toggle(product: { id: number }): Promise<{ success: boolean; error?: string }> {
    if (!authStore.isAuthenticated) {
      return { success: false, error: 'Sign in to save products to your wishlist.' }
    }

    if (toggling.value !== null) return { success: false }
    toggling.value = product.id
    error.value = null

    try {
      const existing = items.value.find(item => item.product.id === product.id)
      if (existing) {
        await wishlistApi.remove(existing.id)
        items.value = items.value.filter(item => item.id !== existing.id)
      } else {
        const created = await wishlistApi.add(product.id)
        items.value = [created, ...items.value]
      }
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update your wishlist')
      error.value = message
      return { success: false, error: message }
    } finally {
      toggling.value = null
    }
  }

  /** Removes one wishlist row by its row id. */
  async function remove(itemId: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await wishlistApi.remove(itemId)
      items.value = items.value.filter(item => item.id !== itemId)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to remove the item')
      error.value = message
      return { success: false, error: message }
    }
  }

  /**
   * Moves one wishlist row into the cart (issue #134) through the existing
   * cart store/API: the product is added to the cart first, then the wishlist
   * row is removed. Running in that order means a failing removal can never
   * lose the product — it stays in both lists and the error is surfaced.
   * Guests carry no wishlist, so they are told to sign in first.
   */
  async function moveToCart(itemId: number): Promise<{ success: boolean; error?: string }> {
    if (!authStore.isAuthenticated) {
      return { success: false, error: 'Sign in to move wishlist items to your cart.' }
    }

    const entry = items.value.find(item => item.id === itemId)
    if (!entry) return { success: false, error: 'This item is no longer in your wishlist.' }

    if (moving.value !== null) return { success: false }
    moving.value = itemId
    error.value = null

    try {
      cartStore.addItem(toWishlistCardProduct(entry.product), 1)
      return await remove(itemId)
    } catch (err) {
      const message = formatApiError(err, 'Failed to move the item to your cart')
      error.value = message
      return { success: false, error: message }
    } finally {
      moving.value = null
    }
  }

  function reset(): void {
    items.value = []
    loaded.value = false
    loading.value = false
    error.value = null
    toggling.value = null
    moving.value = null
  }

  // The wishlist belongs to the account session: it clears on sign-out and
  // reloads after sign-in so the hearts are right on the first render.
  watch(
    () => authStore.isAuthenticated,
    (authed) => {
      if (authed) {
        void load()
      } else {
        reset()
      }
    }
  )

  return {
    items,
    cards,
    count,
    loading,
    loaded,
    error,
    toggling,
    moving,
    isWishlisted,
    load,
    ensureLoaded,
    toggle,
    remove,
    moveToCart,
    reset
  }
})
