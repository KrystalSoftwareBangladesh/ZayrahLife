import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { checkoutApi } from '@/api/checkout'
import type {
  CheckoutValidateResponse,
  OrderDetailResponse
} from '@/api/types'
import { useCartStore } from '@/stores/cart'
import { useCheckoutStore } from '@/stores/checkout'
import { apiError, deferred, flushAll } from '../helpers'

vi.mock('@/api/checkout', () => ({
  checkoutApi: {
    validate: vi.fn(),
    confirm: vi.fn()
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

vi.mock('@/api/customerAddresses', () => ({
  customerAddressesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn()
  }
}))

vi.mock('@/api/shipping', () => ({
  shippingApi: {
    getOptions: vi.fn(),
    getAvailableZones: vi.fn()
  }
}))

function orderFixture(id = 42): OrderDetailResponse {
  return {
    id,
    invoice_number: 'INV-42',
    status: 'PENDING',
    payment_status: 'UNPAID',
    channel: 'WEBSITE',
    items: [],
    pricing: null,
    created_at: '2026-01-10T10:00:00Z',
    sale_date: '2026-01-10'
  }
}

function validateFixture(): CheckoutValidateResponse {
  return {
    is_valid: true,
    cart: {
      id: 1,
      items: [
        { id: 1, product_id: 9, product_name: 'Item', quantity: 2, unit_price: '10.00', line_total: '20.00' }
      ]
    },
    pricing: {
      subtotal: '20.00',
      shipping_charge: '5.00',
      discount_total: '0.00',
      tax_total: '1.60',
      grand_total: '26.60'
    },
    shipping: null,
    errors: []
  }
}

describe('checkout store idempotency-key lifecycle', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const checkout = useCheckoutStore()
    checkout.selectedAddressId = 1
    checkout.selectedShippingMethodId = 2
  })

  it('refuses to place an order without an address and delivery method', async () => {
    const checkout = useCheckoutStore()
    checkout.selectedAddressId = null

    const result = await checkout.placeOrder()

    expect(result.success).toBe(false)
    expect(result.error).toBe('Please choose a delivery address and a delivery method.')
    expect(checkoutApi.confirm).not.toHaveBeenCalled()
    // No key is minted for an attempt that never reaches the backend.
    expect(checkout.idempotencyKey).toBeNull()
  })

  it('reuses one key across retries and clears it only after success', async () => {
    const cart = useCartStore()
    const checkout = useCheckoutStore()
    cart.addItem({ id: 9, name: 'Item', price: 10, images: ['/i.png'], stock: 3 }, 2)

    vi.mocked(checkoutApi.confirm)
      .mockRejectedValueOnce(apiError('Invalid', {
        errors: { shipping_method: ['That delivery method is not available.'] }
      }))
      .mockResolvedValueOnce(orderFixture())

    // First attempt fails after reaching the backend.
    const first = await checkout.placeOrder()
    expect(first.success).toBe(false)
    // Field-level backend errors surface verbatim.
    expect(first.error).toBe('That delivery method is not available.')
    expect(checkout.idempotencyKey).toEqual(expect.any(String))
    expect(vi.mocked(checkoutApi.confirm).mock.calls).toHaveLength(1)

    // A validate call in between must not rotate the key of the attempt.
    const keyBeforeValidate = checkout.idempotencyKey
    vi.mocked(checkoutApi.validate).mockResolvedValue(validateFixture())
    await checkout.validate()
    expect(checkout.idempotencyKey).toBe(keyBeforeValidate)

    // Retry succeeds and carries the very same key.
    const second = await checkout.placeOrder()
    expect(second.success).toBe(true)
    expect(second.order).toMatchObject({ id: 42, invoice_number: 'INV-42' })
    expect(vi.mocked(checkoutApi.confirm).mock.calls).toHaveLength(2)
    const [firstPayload, secondPayload] = vi.mocked(checkoutApi.confirm).mock.calls.map(call => call[0])
    expect(firstPayload.idempotency_key).toEqual(expect.any(String))
    expect(secondPayload.idempotency_key).toBe(firstPayload.idempotency_key)
    expect(firstPayload).toMatchObject({
      shipping_address_id: 1,
      shipping_method_id: 2,
      billing_address_id: null
    })

    // Success clears the key, the local cart and the checkout selection.
    expect(checkout.idempotencyKey).toBeNull()
    expect(cart.items).toHaveLength(0)
    expect(checkout.selectedShippingMethodId).toBeNull()
  })

  it('mints a fresh key for the next checkout attempt', async () => {
    const checkout = useCheckoutStore()
    vi.mocked(checkoutApi.confirm).mockResolvedValue(orderFixture())

    await checkout.placeOrder()
    const firstKey = vi.mocked(checkoutApi.confirm).mock.calls[0][0].idempotency_key

    // The next attempt is a new checkout: the success reset cleared the method.
    checkout.selectedShippingMethodId = 2
    await checkout.placeOrder()
    const secondKey = vi.mocked(checkoutApi.confirm).mock.calls[1][0].idempotency_key

    expect(secondKey).toEqual(expect.any(String))
    expect(secondKey).not.toBe(firstKey)
  })

  it('gives a double-clicked place order the same key so no duplicate order is created', async () => {
    const checkout = useCheckoutStore()
    const pendingConfirm = deferred<OrderDetailResponse>()
    vi.mocked(checkoutApi.confirm).mockReturnValue(pendingConfirm.promise)

    const attemptA = checkout.placeOrder()
    const attemptB = checkout.placeOrder()
    pendingConfirm.resolve(orderFixture())
    const [resultA, resultB] = await Promise.all([attemptA, attemptB])
    await flushAll()

    expect(resultA.success).toBe(true)
    expect(resultB.success).toBe(true)
    expect(vi.mocked(checkoutApi.confirm).mock.calls).toHaveLength(2)
    const [payloadA, payloadB] = vi.mocked(checkoutApi.confirm).mock.calls.map(call => call[0])
    expect(payloadA.idempotency_key).toEqual(expect.any(String))
    expect(payloadB.idempotency_key).toBe(payloadA.idempotency_key)
    expect(checkout.idempotencyKey).toBeNull()
  })

  it('rejects validate without an address and delivery method', async () => {
    const checkout = useCheckoutStore()
    checkout.selectedShippingMethodId = null

    const response = await checkout.validate()

    expect(response).toBeNull()
    expect(checkout.error).toBe('Please choose a delivery address and a delivery method.')
    expect(checkoutApi.validate).not.toHaveBeenCalled()
  })

  it('keeps the backend pricing from validate for the review step', async () => {
    const checkout = useCheckoutStore()
    const fixture = validateFixture()
    vi.mocked(checkoutApi.validate).mockResolvedValue(fixture)

    const response = await checkout.validate()

    expect(response).toEqual(fixture)
    expect(checkout.pricing).toEqual(fixture.pricing)
    expect(vi.mocked(checkoutApi.validate).mock.calls[0][0]).toEqual({
      shipping_address_id: 1,
      shipping_method_id: 2,
      billing_address_id: null
    })
  })
})
