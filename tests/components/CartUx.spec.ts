import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CheckoutSteps from '@/components/cart/CheckoutSteps.vue'
import StickyOrderBar from '@/components/cart/StickyOrderBar.vue'
import CartPage from '@/pages/CartPage.vue'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { flushAll } from '../helpers'

vi.mock('@/api/cart', () => ({
  cartApi: { list: vi.fn(), add: vi.fn(), update: vi.fn(), remove: vi.fn() }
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

const routerMocks = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: routerMocks.push }),
  useRoute: () => ({ fullPath: '/cart' }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

describe('CheckoutSteps', () => {
  it('marks the active step with aria-current and counts the rest', () => {
    const wrapper = mount(CheckoutSteps, { props: { current: 1 } })

    const items = wrapper.findAll('li')
    expect(items).toHaveLength(3)
    expect(items[0].attributes('aria-current')).toBeUndefined()
    expect(items[1].attributes('aria-current')).toBe('step')
    expect(wrapper.text()).toContain('Cart')
    expect(wrapper.text()).toContain('Checkout')
    expect(wrapper.text()).toContain('Confirmation')
  })
})

describe('StickyOrderBar', () => {
  it('shows the formatted total and emits the action', async () => {
    const wrapper = mount(StickyOrderBar, {
      props: { actionLabel: 'Proceed to Checkout', totalLabel: '৳1,200.00' }
    })

    expect(wrapper.text()).toContain('৳1,200.00')
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('action')).toHaveLength(1)
  })
})

describe('CartPage UX', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    routerMocks.push.mockReset()
    useCartStore().items = [
      {
        id: 7,
        name: 'Oud Attar',
        price: 1500,
        image: '/products/7.png',
        quantity: 2,
        selectedColor: null,
        selectedSize: null,
        stock: 3
      }
    ]
  })

  it('shows the progress steps, guest persistence note and stock hint', async () => {
    const wrapper = mount(CartPage)
    await flushAll()

    expect(wrapper.find('[aria-label="Checkout progress"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('shopping as a guest')
    expect(wrapper.text()).toContain('Only 3 left in stock')
  })

  it('says the cart is synced for signed-in shoppers', async () => {
    useAuthStore().user = { id: 1, email: 'shopper@example.com', first_name: 'Nadia' } as never
    const wrapper = mount(CartPage)
    await flushAll()

    expect(wrapper.text()).toContain('synced to your account')
    expect(wrapper.text()).not.toContain('shopping as a guest')
  })

  it('caps the quantity stepper at the line stock', async () => {
    const wrapper = mount(CartPage)
    await flushAll()

    const stepperInput = wrapper.find('input[type="number"]')
    expect(stepperInput.attributes('max')).toBe('3')

    await wrapper.find('button[aria-label="Increase quantity"]').trigger('click')
    const input = wrapper.find('input[type="number"]').element as HTMLInputElement
    expect(input.value).toBe('3')
  })

  it('routes the sticky bar action to the checkout screen', async () => {
    const wrapper = mount(CartPage)
    await flushAll()

    const bar = wrapper.findComponent(StickyOrderBar)
    await bar.find('button').trigger('click')
    expect(routerMocks.push).toHaveBeenCalledWith({ name: 'checkout' })
  })
})
