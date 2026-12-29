import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { checkoutApi } from '@/api/checkout'
import { customerAddressesApi } from '@/api/customerAddresses'
import { shippingApi } from '@/api/shipping'
import type {
  CheckoutValidateResponse,
  CustomerAddress,
  ShippingOptionsResponse
} from '@/api/types'
import CheckoutPage from '@/pages/CheckoutPage.vue'
import { useCartStore } from '@/stores/cart'
import { useCheckoutStore } from '@/stores/checkout'
import { flushAll } from '../helpers'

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

const routerMocks = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: routerMocks.push }),
  useRoute: () => ({ fullPath: '/checkout' }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

function addressFixture(id: number, type: 'SHIPPING' | 'BILLING'): CustomerAddress {
  return {
    id,
    address_type: type,
    first_name: 'Ayesha',
    last_name: 'Rahman',
    phone: '01711000000',
    city: 'Dhaka',
    state: 'Dhaka',
    country: 'Bangladesh',
    address_1: `House ${id}, Road 2`,
    postcode: '1207',
    shipping_zone: 3,
    shipping_zone_name: 'Dhaka Metro'
  }
}

function optionsFixture(
  methodId: number,
  methodName = 'Standard Delivery',
  charge: number | string = 60
): ShippingOptionsResponse {
  return {
    zone: { id: 3, name: 'Dhaka Metro', code: 'DHK' },
    cart_subtotal: 1500,
    options: [
      {
        shipping_method_id: methodId,
        shipping_method_name: methodName,
        shipping_method_code: 'standard',
        base_charge: charge,
        shipping_charge: charge,
        is_free_shipping: Number(charge) === 0,
        free_shipping_threshold: null,
        zone_name: 'Dhaka Metro',
        zone_code: 'DHK'
      }
    ]
  }
}

function validateFixture(overrides: Partial<CheckoutValidateResponse> = {}): CheckoutValidateResponse {
  return {
    is_valid: true,
    cart: { id: 1, items: [] },
    pricing: {
      subtotal: 1500,
      shipping_charge: 60,
      discount_total: 0,
      tax_total: 120,
      grand_total: 1680
    },
    shipping: null,
    errors: [],
    ...overrides
  }
}

function seedCart(): void {
  useCartStore().items = [
    {
      id: 7,
      name: 'Oud Attar',
      price: 1500,
      image: '/products/7.png',
      quantity: 1,
      selectedColor: null,
      selectedSize: null,
      stock: 10
    }
  ]
}

/** The Place Order button at the bottom of the order summary. */
function placeOrderButton(wrapper: VueWrapper) {
  const button = wrapper
    .findAll('button')
    .find(candidate => candidate.text().trim() === 'Place Order')
  expect(button).toBeDefined()
  return button!
}

/** The disabled/active state read from the rendered attribute. */
function isDisabled(button: ReturnType<typeof placeOrderButton>): boolean {
  return button.attributes('disabled') !== undefined
}

function addressRadios(wrapper: VueWrapper) {
  return wrapper
    .findAll('input')
    .filter(input => input.attributes('name') === 'shipping-address')
}

describe('CheckoutPage flow', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    seedCart()
    vi.mocked(customerAddressesApi.list).mockResolvedValue([
      addressFixture(11, 'SHIPPING'),
      addressFixture(12, 'SHIPPING'),
      addressFixture(22, 'BILLING')
    ])
    vi.mocked(shippingApi.getAvailableZones).mockResolvedValue([
      { id: 3, name: 'Dhaka Metro', code: 'DHK', description: '', is_default: true, display_order: 1 }
    ])
    vi.mocked(shippingApi.getOptions).mockResolvedValue(optionsFixture(5))
    vi.mocked(checkoutApi.validate).mockResolvedValue(validateFixture())
    vi.mocked(checkoutApi.confirm).mockResolvedValue({
      id: 99,
      invoice_number: 'INV-99',
      status: 'PENDING',
      payment_status: 'UNPAID',
      channel: 'WEBSITE',
      items: [],
      pricing: null,
      created_at: '2026-01-01T00:00:00Z',
      sale_date: '2026-01-01'
    })
  })

  it('shows the empty-cart state and no checkout panels when the cart is empty', async () => {
    useCartStore().items = []
    const wrapper = mount(CheckoutPage)
    await flushAll()

    expect(wrapper.text()).toContain('Your cart is empty')
    expect(wrapper.text()).not.toContain('Delivery Address')
    expect(wrapper.text()).not.toContain('Place Order')
  })

  it('loads the saved addresses and auto-selects the first delivery method', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    expect(customerAddressesApi.list).toHaveBeenCalledTimes(1)
    expect(shippingApi.getOptions).toHaveBeenCalledWith(11)
    expect(addressRadios(wrapper)).toHaveLength(2)
    expect(wrapper.text()).toContain('Standard Delivery')
  })

  it('reloads the delivery options and revalidates when the delivery address is switched', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    vi.mocked(shippingApi.getOptions).mockResolvedValue(optionsFixture(9, 'Express', 120))
    vi.mocked(checkoutApi.validate).mockClear()

    await addressRadios(wrapper)[1].trigger('change')
    await flushAll()

    expect(shippingApi.getOptions).toHaveBeenLastCalledWith(12)
    const validateCalls = vi.mocked(checkoutApi.validate).mock.calls
    const validatePayload = validateCalls[validateCalls.length - 1]?.[0]
    expect(validatePayload).toEqual({
      shipping_address_id: 12,
      shipping_method_id: 9,
      billing_address_id: null
    })
  })

  it('revalidates when only the delivery method is switched', async () => {
    mount(CheckoutPage)
    await flushAll()

    vi.mocked(checkoutApi.validate).mockClear()
    useCheckoutStore().selectShippingMethod(42)
    await flushAll()

    const validateCalls = vi.mocked(checkoutApi.validate).mock.calls
    expect(validateCalls[validateCalls.length - 1]?.[0]).toMatchObject({
      shipping_address_id: 11,
      shipping_method_id: 42
    })
  })

  it('validates server-side before confirming and navigates to the order detail', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    await placeOrderButton(wrapper).trigger('click')
    await flushAll()

    expect(checkoutApi.validate).toHaveBeenCalled()
    const payload = vi.mocked(checkoutApi.confirm).mock.calls[0][0]
    expect(payload.shipping_address_id).toBe(11)
    expect(payload.shipping_method_id).toBe(5)
    expect(payload.idempotency_key).toBeTruthy()
    expect(payload.notes).toBeUndefined()

    expect(routerMocks.push).toHaveBeenCalledWith({
      name: 'order-detail',
      params: { id: '99' }
    })
  })

  it('sends the order notes with the confirmation payload', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    await wrapper.find('textarea').setValue('Please ring the bell twice')
    await placeOrderButton(wrapper).trigger('click')
    await flushAll()

    expect(vi.mocked(checkoutApi.confirm).mock.calls[0][0].notes).toBe('Please ring the bell twice')
  })

  it('reuses one idempotency key across retries of the same attempt', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    vi.mocked(checkoutApi.confirm).mockRejectedValueOnce(new Error('gateway timeout'))
    await placeOrderButton(wrapper).trigger('click')
    await flushAll()

    expect(wrapper.text()).toContain('gateway timeout')
    const firstKey = vi.mocked(checkoutApi.confirm).mock.calls[0][0].idempotency_key
    expect(firstKey).toBeTruthy()

    // The retry of the failed attempt must reuse the same key.
    await placeOrderButton(wrapper).trigger('click')
    await flushAll()

    expect(vi.mocked(checkoutApi.confirm).mock.calls).toHaveLength(2)
    const secondKey = vi.mocked(checkoutApi.confirm).mock.calls[1][0].idempotency_key
    expect(secondKey).toBe(firstKey)

    // A success clears the key so the next attempt starts a fresh one.
    expect(routerMocks.push).toHaveBeenCalledTimes(1)
    expect(useCheckoutStore().idempotencyKey).toBeNull()
  })

  it('blocks the confirmation when server-side validation fails and surfaces the errors', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    vi.mocked(checkoutApi.validate).mockResolvedValue(
      validateFixture({ is_valid: false, errors: ['The Oud Attar is out of stock.'] })
    )
    await placeOrderButton(wrapper).trigger('click')
    await flushAll()

    expect(wrapper.text()).toContain('The Oud Attar is out of stock.')
    expect(checkoutApi.confirm).not.toHaveBeenCalled()
    expect(routerMocks.push).not.toHaveBeenCalled()
  })

  it('keeps Place Order disabled when no delivery method is available', async () => {
    vi.mocked(shippingApi.getOptions).mockResolvedValue({
      zone: { id: 3, name: 'Dhaka Metro', code: 'DHK' },
      cart_subtotal: 1500,
      options: []
    })
    const wrapper = mount(CheckoutPage)
    await flushAll()

    expect(wrapper.text()).toContain('No delivery methods available for this address.')
    expect(isDisabled(placeOrderButton(wrapper))).toBe(true)
  })

  it('saves a new delivery address through the form and selects it', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    const addButton = wrapper
      .findAll('button')
      .find(candidate => candidate.text().trim() === 'Add New Address')!
    await addButton.trigger('click')

    const form = wrapper.find('form')
    expect(form.exists()).toBe(true)

    vi.mocked(customerAddressesApi.create).mockResolvedValue({
      ...addressFixture(33, 'SHIPPING'),
      first_name: 'Nadia',
      last_name: 'Islam',
      city: 'Chattogram'
    })

    // Fill the AddressForm fields in render order (address 2 stays empty).
    const inputs = wrapper.findAll('input').filter(input => input.attributes('type') !== 'radio')
    await inputs[0].setValue('Nadia')
    await inputs[1].setValue('Islam')
    await inputs[2].setValue('01811000000')
    await inputs[3].setValue('1305')
    await inputs[4].setValue('Road 5')
    await inputs[6].setValue('Chattogram')
    await inputs[7].setValue('Chattogram')
    await wrapper.find('select').setValue('3')
    await form.trigger('submit')
    await flushAll()

    expect(customerAddressesApi.create).toHaveBeenCalledTimes(1)
    const created = vi.mocked(customerAddressesApi.create).mock.calls[0][0]
    expect(created.first_name).toBe('Nadia')
    expect(created.city).toBe('Chattogram')
    expect(created.shipping_zone).toBe(3)

    // The form closes and the saved address becomes the delivery address.
    expect(wrapper.find('form').exists()).toBe(false)
    expect(useCheckoutStore().selectedAddressId).toBe(33)
    expect(wrapper.text()).toContain('Nadia Islam')
  })

  it('surfaces a failed address save inside the form and keeps it open', async () => {
    const wrapper = mount(CheckoutPage)
    await flushAll()

    const addButton = wrapper
      .findAll('button')
      .find(candidate => candidate.text().trim() === 'Add New Address')!
    await addButton.trigger('click')

    vi.mocked(customerAddressesApi.create).mockRejectedValue(new Error('Address limit reached'))

    const inputs = wrapper.findAll('input').filter(input => input.attributes('type') !== 'radio')
    await inputs[0].setValue('Nadia')
    await inputs[1].setValue('Islam')
    await inputs[2].setValue('01811000000')
    await inputs[3].setValue('1305')
    await inputs[4].setValue('Road 5')
    await inputs[6].setValue('Chattogram')
    await inputs[7].setValue('Chattogram')
    await wrapper.find('select').setValue('3')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.text()).toContain('Address limit reached')
    expect(useCheckoutStore().selectedAddressId).toBe(11)
  })
})
