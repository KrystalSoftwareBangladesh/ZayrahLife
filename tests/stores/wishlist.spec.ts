import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { cartApi } from '@/api/cart'
import { wishlistApi } from '@/api/wishlist'
import type { PaginatedResponse, ProductList, WishlistItem } from '@/api/types'
import { useCartStore } from '@/stores/cart'
import { useWishlistStore } from '@/stores/wishlist'
import { apiError, flushAll } from '../helpers'

const authState = vi.hoisted(() => ({ isAuthenticated: true }))

vi.mock('@/api/wishlist', () => ({
  wishlistApi: {
    list: vi.fn(),
    add: vi.fn(),
    remove: vi.fn()
  }
}))

vi.mock('@/api/cart', () => ({
  cartApi: {
    list: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  }
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authState
}))

function product(overrides: Partial<ProductList> = {}): ProductList {
  return {
    id: 7,
    name: 'Serum',
    category: 'Skincare',
    current_selling_price: '1000.00',
    ...overrides
  }
}

function row(overrides: Partial<WishlistItem> = {}): WishlistItem {
  return {
    id: 11,
    product: product(),
    created_at: '2026-01-05T10:00:00Z',
    ...overrides
  }
}

function page<T>(results: T[], next: string | null = null, count = results.length): PaginatedResponse<T> {
  return { count, next, previous: null, results }
}

beforeEach(() => {
  vi.clearAllMocks()
  authState.isAuthenticated = true
  setActivePinia(createPinia())
})

describe('wishlist store', () => {
  it('loads every page and maps rows to card products', async () => {
    const store = useWishlistStore()
    vi.mocked(wishlistApi.list)
      .mockResolvedValueOnce(page([row()], 'https://api/wishlists/?page=2', 2))
      .mockResolvedValueOnce(
        page(
          [row({ id: 12, product: product({ id: 8, current_selling_price: '2000.00', is_out_of_stock: true }) })],
          null,
          2
        )
      )

    await store.load()

    expect(wishlistApi.list).toHaveBeenCalledTimes(2)
    expect(store.items).toHaveLength(2)
    expect(store.isWishlisted(7)).toBe(true)
    expect(store.isWishlisted(8)).toBe(true)
    expect(store.isWishlisted(9)).toBe(false)

    const [first, second] = store.cards
    expect(first.product).toMatchObject({
      id: 7,
      name: 'Serum',
      categoryName: 'Skincare',
      price: 1000,
      originalPrice: null,
      outOfStock: false
    })
    expect(second.product).toMatchObject({ id: 8, price: 2000, outOfStock: true, stock: 0 })
  })

  it('maps a sale row to the discounted price with the regular one behind it', async () => {
    const store = useWishlistStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(
      page([
        row({
          product: product({
            current_selling_price: '1000.00',
            effective_price: '800.00',
            is_on_sale: true,
            discount_percent: 20
          })
        })
      ])
    )

    await store.load()

    expect(store.cards[0].product).toMatchObject({
      price: 800,
      originalPrice: 1000,
      discountPercent: 20
    })
  })

  it('toggle adds a missing product and removes an existing row', async () => {
    const store = useWishlistStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(page([row()]))
    vi.mocked(wishlistApi.add).mockResolvedValue(row({ id: 13, product: product({ id: 9 }) }))
    vi.mocked(wishlistApi.remove).mockResolvedValue(undefined)

    await store.load()

    const added = await store.toggle({ id: 9 })
    expect(added.success).toBe(true)
    expect(wishlistApi.add).toHaveBeenCalledWith(9)
    expect(store.isWishlisted(9)).toBe(true)

    const removed = await store.toggle({ id: 7 })
    expect(removed.success).toBe(true)
    expect(wishlistApi.remove).toHaveBeenCalledWith(11)
    expect(store.isWishlisted(7)).toBe(false)
  })

  it('reports API failures on toggle instead of throwing', async () => {
    const store = useWishlistStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(page([]))
    vi.mocked(wishlistApi.add).mockRejectedValue(apiError('nope'))

    await store.load()
    const result = await store.toggle({ id: 7 })

    expect(result.success).toBe(false)
    expect(result.error).toBe('nope')
    expect(store.error).toBe('nope')
    expect(store.toggling).toBeNull()
  })
})

describe('wishlist extras (issue #134)', () => {
  it('exposes the row count for the header badge and clears it on reset', async () => {
    const store = useWishlistStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(
      page([row(), row({ id: 12, product: product({ id: 8 }) })])
    )

    expect(store.count).toBe(0)

    await store.load()

    expect(store.count).toBe(2)

    store.reset()

    expect(store.count).toBe(0)
  })

  it('moves a row to the cart and drops it from the wishlist', async () => {
    const store = useWishlistStore()
    const cart = useCartStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(page([row()]))
    vi.mocked(wishlistApi.remove).mockResolvedValue(undefined)
    vi.mocked(cartApi.add).mockResolvedValue({ id: 55, quantity: 1, product: { id: 7, name: 'Serum' } })
    await store.load()

    const result = await store.moveToCart(11)

    expect(result.success).toBe(true)
    expect(wishlistApi.remove).toHaveBeenCalledWith(11)
    expect(store.items).toHaveLength(0)
    expect(store.count).toBe(0)

    expect(cart.items).toHaveLength(1)
    expect(cart.items[0]).toMatchObject({ id: 7, name: 'Serum', price: 1000, quantity: 1 })

    await flushAll()
    expect(cartApi.add).toHaveBeenCalledWith(7, 1)
  })

  it('keeps the wishlist row when the removal fails so nothing is lost', async () => {
    const store = useWishlistStore()
    const cart = useCartStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(page([row()]))
    vi.mocked(wishlistApi.remove).mockRejectedValue(apiError('removal exploded'))
    vi.mocked(cartApi.add).mockResolvedValue({ id: 55, quantity: 1, product: { id: 7, name: 'Serum' } })
    await store.load()

    const result = await store.moveToCart(11)

    expect(result.success).toBe(false)
    expect(result.error).toBe('removal exploded')
    expect(store.error).toBe('removal exploded')
    expect(store.moving).toBeNull()
    expect(store.items).toHaveLength(1)
    expect(cart.items).toHaveLength(1)
  })

  it('refuses unknown rows and guests without touching either list', async () => {
    const store = useWishlistStore()
    vi.mocked(wishlistApi.list).mockResolvedValue(page([row()]))
    await store.load()

    const unknown = await store.moveToCart(999)

    expect(unknown.success).toBe(false)
    expect(wishlistApi.remove).not.toHaveBeenCalled()
    expect(cartApi.add).not.toHaveBeenCalled()
    expect(store.items).toHaveLength(1)

    authState.isAuthenticated = false
    store.reset()

    const guest = await store.moveToCart(11)

    expect(guest.success).toBe(false)
    expect(guest.error).toContain('Sign in')
    expect(wishlistApi.remove).not.toHaveBeenCalled()
    expect(cartApi.add).not.toHaveBeenCalled()
    expect(store.count).toBe(0)
  })
})
