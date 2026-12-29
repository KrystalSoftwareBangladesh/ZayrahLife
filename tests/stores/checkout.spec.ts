import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { checkoutApi } from '@/api/checkout'
import { customerAddressesApi } from '@/api/customerAddresses'
import { shippingApi } from '@/api/shipping'
import type {
  CheckoutValidateResponse,
  CustomerAddress,
  CustomerAddressCreateRequest,
  OrderDetailResponse
} from '@/api/types'
import { useCartStore } from '@/stores/cart'
import { CHECKOUT_DEFAULT_ADDRESS_KEY, useCheckoutStore } from '@/stores/checkout'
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

function addressFixture(id: number, overrides: Partial<CustomerAddress> = {}): CustomerAddress {
  return {
    id,
    address_type: 'SHIPPING',
    first_name: 'Ada',
    last_name: 'Lovelace',
    phone: '01700000000',
    city: 'Dhaka',
    state: 'Dhaka',
    country: 'Bangladesh',
    address_1: `House ${id}`,
    postcode: '1205',
    shipping_zone: 1,
    shipping_zone_name: 'Dhaka North',
    shipping_zone_code: 'DHN',
    created_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

function addressCreatePayload(overrides: Partial<CustomerAddressCreateRequest> = {}): CustomerAddressCreateRequest {
  return {
    address_type: 'SHIPPING',
    first_name: 'Ada',
    last_name: 'Lovelace',
    phone: '01700000000',
    address_1: 'House 5',
    city: 'Dhaka',
    state: 'Dhaka',
    postcode: '1205',
    country: 'Bangladesh',
    shipping_zone: 1,
    ...overrides
  }
}

function primeAddressApi(rows: CustomerAddress[]): void {
  vi.mocked(customerAddressesApi.list).mockResolvedValue(rows)
  vi.mocked(shippingApi.getAvailableZones).mockResolvedValue([])
  vi.mocked(shippingApi.getOptions).mockResolvedValue({
    zone: { id: 1, name: 'Dhaka North', code: 'DHN' },
    cart_subtotal: '0.00',
    options: []
  })
}

describe('checkout order notes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const checkout = useCheckoutStore()
    checkout.selectedAddressId = 1
    checkout.selectedShippingMethodId = 2
    vi.mocked(checkoutApi.confirm).mockResolvedValue(orderFixture())
  })

  it('sends the trimmed notes with the order and clears them after success', async () => {
    const checkout = useCheckoutStore()
    checkout.orderNotes = '  Please ring the bell.  '

    const result = await checkout.placeOrder()

    expect(result.success).toBe(true)
    expect(vi.mocked(checkoutApi.confirm).mock.calls[0][0].notes).toBe('Please ring the bell.')
    expect(checkout.orderNotes).toBe('')
  })

  it('omits the notes field when it is left blank', async () => {
    const checkout = useCheckoutStore()
    checkout.orderNotes = '   '

    await checkout.placeOrder()

    expect(vi.mocked(checkoutApi.confirm).mock.calls[0][0].notes).toBeUndefined()
  })

  it('keeps the notes across a failed attempt so a retry still carries them', async () => {
    const checkout = useCheckoutStore()
    checkout.orderNotes = 'Ring the bell'
    vi.mocked(checkoutApi.confirm)
      .mockRejectedValueOnce(apiError('boom'))
      .mockResolvedValueOnce(orderFixture())

    const first = await checkout.placeOrder()
    expect(first.success).toBe(false)
    expect(checkout.orderNotes).toBe('Ring the bell')

    await checkout.placeOrder()
    expect(vi.mocked(checkoutApi.confirm).mock.calls[1][0].notes).toBe('Ring the bell')
  })
})

describe('checkout default delivery address (client-side preference)', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('preselects the persisted default on init and keeps it across a reload', async () => {
    localStorage.setItem(CHECKOUT_DEFAULT_ADDRESS_KEY, '2')
    setActivePinia(createPinia())
    primeAddressApi([addressFixture(1), addressFixture(2)])
    const checkout = useCheckoutStore()

    await checkout.init()

    expect(checkout.selectedAddressId).toBe(2)
    expect(checkout.defaultAddressId).toBe(2)

    // A fresh store over the same storage (the reload case) still prefers it.
    setActivePinia(createPinia())
    const reloaded = useCheckoutStore()
    await reloaded.init()
    expect(reloaded.selectedAddressId).toBe(2)
    expect(reloaded.defaultAddressId).toBe(2)
  })

  it('falls back to the first address when the default is missing or stale', async () => {
    localStorage.setItem(CHECKOUT_DEFAULT_ADDRESS_KEY, '99')
    setActivePinia(createPinia())
    primeAddressApi([addressFixture(1), addressFixture(2)])
    const checkout = useCheckoutStore()

    await checkout.init()

    expect(checkout.selectedAddressId).toBe(1)
  })

  it('persists a chosen default so the next visit preselects it', async () => {
    setActivePinia(createPinia())
    primeAddressApi([addressFixture(1), addressFixture(2)])
    const checkout = useCheckoutStore()
    await checkout.init()
    expect(checkout.selectedAddressId).toBe(1)

    checkout.setDefaultAddress(2)

    expect(checkout.defaultAddressId).toBe(2)
    expect(localStorage.getItem(CHECKOUT_DEFAULT_ADDRESS_KEY)).toBe('2')

    setActivePinia(createPinia())
    const next = useCheckoutStore()
    await next.init()
    expect(next.selectedAddressId).toBe(2)
  })

  it('makes the first saved delivery address the default', async () => {
    setActivePinia(createPinia())
    primeAddressApi([])
    vi.mocked(customerAddressesApi.create).mockResolvedValue(addressFixture(5))
    const checkout = useCheckoutStore()
    await checkout.init()

    const result = await checkout.addAddress(addressCreatePayload())

    expect(result.success).toBe(true)
    expect(checkout.selectedAddressId).toBe(5)
    expect(checkout.defaultAddressId).toBe(5)
    expect(localStorage.getItem(CHECKOUT_DEFAULT_ADDRESS_KEY)).toBe('5')
  })

  it('never overrides an existing default with a newly created address', async () => {
    localStorage.setItem(CHECKOUT_DEFAULT_ADDRESS_KEY, '2')
    setActivePinia(createPinia())
    primeAddressApi([addressFixture(2)])
    vi.mocked(customerAddressesApi.create).mockResolvedValue(addressFixture(5))
    const checkout = useCheckoutStore()
    await checkout.init()

    await checkout.addAddress(addressCreatePayload())

    expect(checkout.defaultAddressId).toBe(2)
    expect(checkout.selectedAddressId).toBe(5)
  })
})

describe('checkout billing address selection', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('sends the chosen billing address and falls back to null (same as delivery)', async () => {
    const checkout = useCheckoutStore()
    checkout.selectedAddressId = 1
    checkout.selectedShippingMethodId = 2
    vi.mocked(checkoutApi.confirm).mockResolvedValue(orderFixture())

    checkout.selectBillingAddress(8)
    await checkout.placeOrder()
    expect(vi.mocked(checkoutApi.confirm).mock.calls[0][0].billing_address_id).toBe(8)

    checkout.selectedShippingMethodId = 2
    checkout.selectBillingAddress(null)
    await checkout.placeOrder()
    expect(vi.mocked(checkoutApi.confirm).mock.calls[1][0].billing_address_id).toBeNull()
  })

  it('selects a newly created billing address without touching the delivery selection', async () => {
    const checkout = useCheckoutStore()
    checkout.selectedAddressId = 1
    primeAddressApi([addressFixture(1)])
    vi.mocked(customerAddressesApi.create).mockResolvedValue(
      addressFixture(7, { address_type: 'BILLING' })
    )

    const result = await checkout.addAddress(addressCreatePayload({ address_type: 'BILLING' }))

    expect(result.success).toBe(true)
    expect(checkout.selectedBillingAddressId).toBe(7)
    // The delivery selection and its options stay untouched.
    expect(checkout.selectedAddressId).toBe(1)
    expect(shippingApi.getOptions).not.toHaveBeenCalled()
    // And a billing address never becomes the default delivery address.
    expect(checkout.defaultAddressId).toBeNull()
    expect(localStorage.getItem(CHECKOUT_DEFAULT_ADDRESS_KEY)).toBeNull()
  })
})
