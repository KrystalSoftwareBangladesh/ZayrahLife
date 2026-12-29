import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ProductCard from '@/components/product/ProductCard.vue'
import { flushAll } from '../helpers'

const storeMocks = vi.hoisted(() => ({
  cart: { addItem: vi.fn() },
  auth: { isAuthenticated: true },
  wishlist: {
    ensureLoaded: vi.fn(),
    isWishlisted: vi.fn(),
    toggling: null as number | null,
    toggle: vi.fn()
  },
  router: { push: vi.fn() }
}))

vi.mock('@/stores/cart', () => ({ useCartStore: () => storeMocks.cart }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => storeMocks.auth }))
vi.mock('@/stores/wishlist', () => ({ useWishlistStore: () => storeMocks.wishlist }))

vi.mock('@/api/reviews', () => ({
  getSummaryCached: vi.fn(),
  seedSummaryCache: vi.fn()
}))

vi.mock('vue-router', () => ({
  useRouter: () => storeMocks.router,
  useRoute: () => ({ fullPath: '/products?category=attar' }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

interface ProductFixture {
  id: number
  name: string
  images: string[]
  price: number
  stock: number
  originalPrice?: number | null
  discountPercent?: number | null
  categoryName?: string
  outOfStock?: boolean
  upcoming?: boolean
  colors?: string[] | null
  variants?: Array<{ id: number; color: string; size: string | null; price: number; stock: number }>
  average_rating?: number | null
  total_reviews?: number | null
  rating?: number | null
  reviewCount?: number | null
}

function productFixture(overrides: Partial<ProductFixture> = {}): ProductFixture {
  return {
    id: 7,
    name: 'Oud Attar',
    images: ['/products/7.png'],
    price: 1500,
    stock: 10,
    categoryName: 'Attar',
    ...overrides
  }
}

function buttonByText(wrapper: VueWrapper, text: string) {
  const button = wrapper
    .findAll('button')
    .find(candidate => candidate.text().trim() === text)
  expect(button).toBeDefined()
  return button!
}

describe('ProductCard add-to-cart and availability', () => {
  beforeEach(() => {
    storeMocks.auth.isAuthenticated = true
    storeMocks.wishlist.toggling = null
    storeMocks.wishlist.isWishlisted.mockReturnValue(false)
  })

  it('adds the default in-stock variant to the cart without navigating', async () => {
    const wrapper = mount(ProductCard, {
      props: {
        product: productFixture({
          colors: ['Red'],
          variants: [
            { id: 11, color: 'Red', size: 'M', price: 1200, stock: 0 },
            { id: 12, color: 'Red', size: 'L', price: 1300, stock: 4 }
          ]
        })
      }
    })
    await flushAll()

    await buttonByText(wrapper, 'Add').trigger('click')

    expect(storeMocks.cart.addItem).toHaveBeenCalledTimes(1)
    // The first variant with stock wins over the sold-out one.
    expect(storeMocks.cart.addItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7 }),
      1,
      'Red',
      'L',
      1300,
      12
    )
    // The card must not navigate when the add button is used.
    expect(storeMocks.router.push).not.toHaveBeenCalled()
  })

  it('falls back to the product price and first color when there are no variants', async () => {
    const wrapper = mount(ProductCard, {
      props: { product: productFixture({ colors: ['Blue'] }) }
    })
    await flushAll()

    await buttonByText(wrapper, 'Add').trigger('click')

    expect(storeMocks.cart.addItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7 }),
      1,
      'Blue',
      null,
      1500,
      undefined
    )
  })

  it('navigates to the product detail when the card body is clicked', async () => {
    const wrapper = mount(ProductCard, { props: { product: productFixture() } })
    await flushAll()

    await wrapper.find('h3').trigger('click')

    expect(storeMocks.router.push).toHaveBeenCalledWith({
      name: 'product-detail',
      params: { id: 7 }
    })
  })

  it('disables the add button and shows the sold-out state when out of stock', async () => {
    const wrapper = mount(ProductCard, {
      props: { product: productFixture({ stock: 0, outOfStock: true }) }
    })
    await flushAll()

    expect(wrapper.text()).toContain('Out of Stock')
    const add = buttonByText(wrapper, 'Sold Out')
    expect(add.attributes('disabled')).toBeDefined()

    await add.trigger('click')
    expect(storeMocks.cart.addItem).not.toHaveBeenCalled()
  })

  it('shows the coming-soon state for upcoming products', async () => {
    const wrapper = mount(ProductCard, {
      props: { product: productFixture({ upcoming: true, stock: 0 }) }
    })
    await flushAll()

    expect(wrapper.text()).toContain('Coming Soon')
    const soon = buttonByText(wrapper, 'Soon')
    expect(soon.attributes('disabled')).toBeDefined()

    await soon.trigger('click')
    expect(storeMocks.cart.addItem).not.toHaveBeenCalled()
  })

  it('flags low stock without disabling the add button', async () => {
    const wrapper = mount(ProductCard, {
      props: { product: productFixture({ stock: 3 }) }
    })
    await flushAll()

    expect(wrapper.text()).toContain('Low Stock')
    expect(buttonByText(wrapper, 'Add').attributes('disabled')).toBeUndefined()
  })

  it('renders the sale badge with the discount percentage', async () => {
    const wrapper = mount(ProductCard, {
      props: { product: productFixture({ originalPrice: 2000, discountPercent: 25 }) }
    })
    await flushAll()

    expect(wrapper.text()).toContain('SALE -25%')
  })

  it('renders the rating row only when a real summary is known', async () => {
    const rated = mount(ProductCard, {
      props: { product: productFixture({ rating: 4.5, reviewCount: 12 }) }
    })
    await flushAll()

    expect(rated.text()).toContain('(12)')

    const unrated = mount(ProductCard, {
      props: { product: productFixture({ rating: 0, reviewCount: 0 }) }
    })
    await flushAll()

    expect(unrated.text()).not.toContain('(0)')
  })

  it('sends guests to the sign-in page when toggling the wishlist', async () => {
    storeMocks.auth.isAuthenticated = false
    const wrapper = mount(ProductCard, { props: { product: productFixture() } })
    await flushAll()

    await wrapper.find('button[aria-label]').trigger('click')

    expect(storeMocks.wishlist.toggle).not.toHaveBeenCalled()
    expect(storeMocks.router.push).toHaveBeenCalledWith({
      name: 'login',
      query: { redirect: '/products?category=attar' }
    })
  })

  it('toggles the wishlist for signed-in customers and reflects the state', async () => {
    storeMocks.wishlist.isWishlisted.mockReturnValue(true)
    const wrapper = mount(ProductCard, { props: { product: productFixture() } })
    await flushAll()

    const heart = wrapper.find('button[aria-label]')
    expect(heart.attributes('aria-label')).toBe('Remove from wishlist')
    expect(heart.attributes('aria-pressed')).toBe('true')

    await heart.trigger('click')

    expect(storeMocks.wishlist.toggle).toHaveBeenCalledWith({ id: 7 })
    expect(storeMocks.router.push).not.toHaveBeenCalled()
  })

  it('disables the wishlist heart while a toggle is in flight', async () => {
    storeMocks.wishlist.toggling = 7
    const wrapper = mount(ProductCard, { props: { product: productFixture() } })
    await flushAll()

    expect(wrapper.find('button[aria-label]').attributes('disabled')).toBeDefined()
  })
})
