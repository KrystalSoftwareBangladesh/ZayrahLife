import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { checkoutApi } from '@/api/checkout'
import { customerAddressesApi } from '@/api/customerAddresses'
import { shippingApi } from '@/api/shipping'
import type { CustomerAddress, ShippingOptionsResponse } from '@/api/types'
import CheckoutPage from '@/pages/CheckoutPage.vue'
import CustomerAddressesTab from '@/components/admin/customers/CustomerAddressesTab.vue'
import { useCartStore } from '@/stores/cart'
import { CHECKOUT_DEFAULT_ADDRESS_KEY } from '@/stores/checkout'

/**
 * Component tests round 2 (issue #180): the saved-address picker.
 *
 * The checkout's delivery-address picker is the app's address picker: which
 * address is selected (and its persisted default) decides the delivery
 * options and the whole pricing run. These specs pin the picker-specific
 * behaviour — default preference persistence, option reloading on switch and
 * the customer-360 address panel's states — on top of CheckoutPage.spec.ts's
 * flow coverage.
 */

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

vi.mock('@/components/account/AddressForm.vue', () => ({
  default: { name: 'AddressForm', template: '<form class="address-form-stub" />' }
}))

vi.mock('@/components/cart/OrderSummary.vue', () => ({
  default: { name: 'OrderSummary', template: '<div class="order-summary-stub" />' }
}))

function addressFixture(id: number): CustomerAddress {
  return {
    id,
    address_type: 'SHIPPING',
    first_name: 'Ayesha',
    last_name: `Rahman ${id}`,
    phone: '01711000000',
    city: 'Dhaka',
    state: 'Dhaka',
    country: 'Bangladesh',
    address_1: `House ${id}, Road 2`,
    postcode: '1207',
    shipping_zone: 3,
    shipping_zone_name: 'Dhaka Metro',
    shipping_zone_code: 'DHK',
    created_at: '2026-01-01T00:00:00Z'
  }
}

const shippingOptions: ShippingOptionsResponse = {
  zone: { id: 3, name: 'Dhaka Metro', code: 'DHK' },
  cart_subtotal: '100.00',
  options: [{
    shipping_method_id: 2,
    shipping_method_name: 'Standard Delivery',
    shipping_method_code: 'STD',
    base_charge: '5.00',
    shipping_charge: '5.00',
    is_free_shipping: false,
    free_shipping_threshold: null,
    zone_name: 'Dhaka Metro',
    zone_code: 'DHK'
  }]
}

describe('checkout saved-address picker', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.removeItem(CHECKOUT_DEFAULT_ADDRESS_KEY)
    routerMocks.push.mockClear()
    vi.mocked(customerAddressesApi.list).mockResolvedValue([addressFixture(1), addressFixture(2)])
    vi.mocked(shippingApi.getAvailableZones).mockResolvedValue([])
    vi.mocked(shippingApi.getOptions).mockResolvedValue(shippingOptions)
    vi.mocked(checkoutApi.validate).mockResolvedValue({
      is_valid: true,
      cart: null,
      pricing: null,
      shipping: null,
      errors: []
    })
    useCartStore().addItem({ id: 9, name: 'Item', price: 10, images: ['/i.png'], stock: 3 }, 1)
  })

  async function mountCheckout(): Promise<VueWrapper> {
    const wrapper = mount(CheckoutPage, {
      global: { stubs: { teleport: true } }
    })
    await flushPromises()
    return wrapper
  }

  it('preselects the persisted default address and loads its delivery options', async () => {
    localStorage.setItem(CHECKOUT_DEFAULT_ADDRESS_KEY, '2')
    const wrapper = await mountCheckout()

    const radios = wrapper.findAll('input[name="shipping-address"]')
    expect(radios).toHaveLength(2)
    expect((radios[1]!.element as HTMLInputElement).checked).toBe(true)
    expect(shippingApi.getOptions).toHaveBeenCalledWith(2)

    // The badge follows the persisted preference.
    expect(wrapper.text()).toContain('Default')
  })

  it('falls back to the first saved address without a preference', async () => {
    const wrapper = await mountCheckout()

    const radios = wrapper.findAll('input[name="shipping-address"]')
    expect((radios[0]!.element as HTMLInputElement).checked).toBe(true)
    expect(shippingApi.getOptions).toHaveBeenCalledWith(1)
  })

  it('reloads the delivery options when the picked address changes', async () => {
    const wrapper = await mountCheckout()
    expect(shippingApi.getOptions).toHaveBeenCalledWith(1)

    const radios = wrapper.findAll('input[name="shipping-address"]')
    await radios[1]!.setValue(true)
    await flushPromises()

    expect(shippingApi.getOptions).toHaveBeenCalledWith(2)
    // The picked method is gone until the new options arrive and are picked.
    expect(wrapper.text()).toContain('Standard Delivery')
  })

  it('persists a new default address and moves the badge', async () => {
    const wrapper = await mountCheckout()

    // With no preference yet, both cards offer the action.
    const makeDefault = () => wrapper.findAll('button').filter(button => button.text().trim() === 'Make default')
    expect(makeDefault()).toHaveLength(2)
    await makeDefault()[1]!.trigger('click')
    await flushPromises()

    expect(localStorage.getItem(CHECKOUT_DEFAULT_ADDRESS_KEY)).toBe('2')
    // The action is replaced by the badge on the new default; the other stays.
    expect(makeDefault()).toHaveLength(1)
    expect(wrapper.text()).toContain('Default')
    expect(shippingApi.getOptions).toHaveBeenLastCalledWith(2)
  })
})

describe('CustomerAddressesTab', () => {
  it('renders the saved addresses with their delivery area', () => {
    const wrapper = mount(CustomerAddressesTab, {
      props: {
        addresses: [addressFixture(1)],
        loading: false,
        error: null
      }
    })

    expect(wrapper.text()).toContain('SHIPPING')
    expect(wrapper.text()).toContain('Ayesha Rahman 1')
    expect(wrapper.text()).toContain('House 1, Road 2')
    expect(wrapper.text()).toContain('Dhaka Metro')
    expect(wrapper.text()).toContain('01711000000')
  })

  it('shows loading, error and empty states', async () => {
    const wrapper = mount(CustomerAddressesTab, {
      props: { addresses: [], loading: true, error: null }
    })
    expect(wrapper.text()).toContain('Loading addresses...')

    await wrapper.setProps({ loading: false, error: 'Could not load the addresses.' })
    expect(wrapper.text()).toContain('Could not load the addresses.')

    await wrapper.setProps({ error: null })
    expect(wrapper.text()).toContain('No saved addresses.')
  })
})
