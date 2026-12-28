import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { cartApi } from '@/api/cart'
import type { CartItemResponse, CartProductRef } from '@/api/types'
import { useAuthStore, type StorefrontUser } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { apiError, deferred, flushAll } from '../helpers'

vi.mock('@/api/cart', () => ({
  cartApi: {
    list: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  }
}))

vi.mock('@/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    requestPasswordReset: vi.fn(),
    confirmPasswordReset: vi.fn()
  }
}))

function productRef(id: number, name: string, price: number, stock = 10): CartProductRef {
  return { id, name, current_selling_price: price, stock }
}

function serverLine(cartItemId: number, product: CartProductRef, quantity: number): CartItemResponse {
  return { id: cartItemId, quantity, product }
}

function localProduct(id: number, name: string, price = 10, stock = 5) {
  return { id, name, price, images: [`/products/${id}.png`], stock }
}

const signedInUser: StorefrontUser = {
  id: 1,
  name: 'Test User',
  email: 'test@example.com',
  username: 'test',
  firstName: 'Test',
  middleName: null,
  lastName: 'User'
}

describe('cart store sync semantics', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps the cart fully local and offline while signed out', async () => {
    const cart = useCartStore()

    cart.addItem(localProduct(1, 'Guest item'), 2)
    cart.updateQuantity(0, 5)
    cart.removeItem(0)

    await flushAll()

    expect(cart.items).toHaveLength(0)
    expect(cartApi.list).not.toHaveBeenCalled()
    expect(cartApi.add).not.toHaveBeenCalled()
    expect(cartApi.update).not.toHaveBeenCalled()
    expect(cartApi.remove).not.toHaveBeenCalled()
  })

  it('merges guest lines into the server cart on sign-in and keeps the variant selection', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    cart.addItem(localProduct(1, 'A'), 2, 'Red', 'M', 15, 55)
    cart.addItem(localProduct(2, 'B'), 1)
    expect(cartApi.add).not.toHaveBeenCalled()

    vi.mocked(cartApi.add).mockImplementation(async (productId, quantity) =>
      serverLine(productId === 1 ? 11 : 12, productRef(productId, productId === 1 ? 'A' : 'B', 10), quantity)
    )
    vi.mocked(cartApi.list).mockResolvedValue([
      serverLine(11, productRef(1, 'A', 15), 2),
      serverLine(12, productRef(2, 'B', 10), 1),
      // An account line that was already on the server: never re-added.
      serverLine(13, productRef(3, 'C', 20), 4)
    ])

    auth.user = signedInUser
    await flushAll()

    expect(vi.mocked(cartApi.add).mock.calls).toEqual([[1, 2], [2, 1]])
    expect(cartApi.list).toHaveBeenCalledTimes(1)

    expect(cart.items).toHaveLength(3)
    const mergedA = cart.items.find(item => item.id === 1)
    expect(mergedA).toMatchObject({
      cartItemId: 11,
      quantity: 2,
      variantId: 55,
      selectedColor: 'Red',
      selectedSize: 'M'
    })
    const mergedB = cart.items.find(item => item.id === 2)
    expect(mergedB).toMatchObject({ cartItemId: 12, quantity: 1, selectedColor: null, selectedSize: null })
    expect(cart.items.find(item => item.id === 3)).toMatchObject({ cartItemId: 13, quantity: 4 })
  })

  it('continues the sign-in merge when one line fails to reach the server', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    cart.addItem(localProduct(1, 'A'), 1)
    cart.addItem(localProduct(2, 'B'), 1)

    vi.mocked(cartApi.add).mockImplementation(async (productId, quantity) => {
      if (productId === 1) throw apiError('Server rejected the line')
      return serverLine(12, productRef(2, 'B', 10), quantity)
    })
    vi.mocked(cartApi.list).mockResolvedValue([serverLine(12, productRef(2, 'B', 10), 1)])

    auth.user = signedInUser
    await flushAll()

    // Both lines were attempted and the server state was still loaded.
    expect(vi.mocked(cartApi.add).mock.calls).toEqual([[1, 1], [2, 1]])
    expect(cartApi.list).toHaveBeenCalled()
    expect(cart.items).toHaveLength(1)
    expect(cart.items[0]).toMatchObject({ id: 2, cartItemId: 12 })
  })

  it('serialises the mutations of one line and converges on the last quantity', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([serverLine(7, productRef(1, 'A', 10), 1)])
    auth.user = signedInUser
    await flushAll()

    const firstUpdate = deferred<CartItemResponse>()
    vi.mocked(cartApi.update)
      .mockReturnValueOnce(firstUpdate.promise)
      .mockResolvedValue(serverLine(7, productRef(1, 'A', 10), 3))

    cart.updateQuantity(0, 2)
    await flushAll()
    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[7, 2]])

    // A second edit queues behind the in-flight PATCH instead of racing it.
    cart.updateQuantity(0, 3)
    await flushAll()
    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[7, 2]])

    firstUpdate.resolve(serverLine(7, productRef(1, 'A', 10), 2))
    await flushAll()
    // The queued run re-reads the line, so the server converges on 3.
    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[7, 2], [7, 3]])
  })

  it('keeps a separate sync queue per line', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([
      serverLine(7, productRef(1, 'A', 10), 1),
      serverLine(8, productRef(2, 'B', 10), 1)
    ])
    auth.user = signedInUser
    await flushAll()

    const slowUpdate = deferred<CartItemResponse>()
    vi.mocked(cartApi.update).mockReturnValueOnce(slowUpdate.promise)

    cart.updateQuantity(0, 2) // line 7 — stays in flight
    cart.updateQuantity(1, 5) // line 8
    await flushAll()

    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[7, 2], [8, 5]])

    slowUpdate.resolve(serverLine(7, productRef(1, 'A', 10), 2))
    await flushAll()
    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[7, 2], [8, 5]])
  })

  it('deletes the server line when the quantity drops to zero', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([serverLine(7, productRef(1, 'A', 10), 1)])
    auth.user = signedInUser
    await flushAll()

    cart.updateQuantity(0, 0)
    await flushAll()

    expect(cart.items).toHaveLength(0)
    expect(vi.mocked(cartApi.remove).mock.calls).toEqual([[7]])
    expect(cartApi.update).not.toHaveBeenCalled()
  })

  it('reconciles the server line id when an add response carries none', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([])
    auth.user = signedInUser
    await flushAll()

    vi.mocked(cartApi.add).mockResolvedValue({
      quantity: 1,
      product: productRef(7, 'Widget', 10)
    } as unknown as CartItemResponse)
    vi.mocked(cartApi.list).mockResolvedValue([serverLine(42, productRef(7, 'Widget', 10), 1)])

    cart.addItem(localProduct(7, 'Widget'), 1)
    await flushAll()

    expect(cart.items[0]).toMatchObject({ id: 7, cartItemId: 42 })

    // The next edit updates the reconciled line instead of adding a duplicate.
    cart.updateQuantity(0, 4)
    await flushAll()
    expect(cartApi.add).toHaveBeenCalledTimes(1)
    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[42, 4]])
    expect(cartApi.remove).not.toHaveBeenCalled()
  })

  it('reconciles from the server when a sync fails', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([serverLine(7, productRef(1, 'A', 10), 1)])
    auth.user = signedInUser
    await flushAll()

    vi.mocked(cartApi.update).mockRejectedValue(apiError('Conflict'))
    vi.mocked(cartApi.list).mockResolvedValue([serverLine(7, productRef(1, 'A', 10), 4)])

    cart.updateQuantity(0, 5)
    await flushAll()

    expect(vi.mocked(cartApi.update).mock.calls).toEqual([[7, 5]])
    // The authoritative server state wins over the optimistic local one.
    expect(cartApi.list).toHaveBeenCalledTimes(2)
    expect(cart.items[0]).toMatchObject({ cartItemId: 7, quantity: 4 })
  })

  it('clearCart deletes every server line', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([
      serverLine(7, productRef(1, 'A', 10), 1),
      serverLine(8, productRef(2, 'B', 10), 2)
    ])
    auth.user = signedInUser
    await flushAll()

    cart.clearCart()
    await flushAll()

    expect(cart.items).toHaveLength(0)
    expect(vi.mocked(cartApi.remove).mock.calls).toEqual([[7], [8]])
    expect(cartApi.update).not.toHaveBeenCalled()
  })

  it('clears the cart on sign-out without touching the server', async () => {
    const auth = useAuthStore()
    const cart = useCartStore()

    vi.mocked(cartApi.list).mockResolvedValue([serverLine(7, productRef(1, 'A', 10), 1)])
    auth.user = signedInUser
    await flushAll()
    expect(cart.items).toHaveLength(1)

    vi.mocked(cartApi.remove).mockClear()
    auth.user = null
    await flushAll()

    expect(cart.items).toHaveLength(0)
    expect(cartApi.remove).not.toHaveBeenCalled()
  })
})
