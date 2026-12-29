import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ProductReviews from '@/components/product/ProductReviews.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import { flushAll } from '../helpers'

const storeMocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true },
  review: {
    summary: null as { average_rating: number; total_reviews: number } | null,
    reviews: [] as Array<Record<string, unknown>>,
    total: 0,
    eligibility: null as { can_review: boolean; reason: string | null } | null,
    loading: false,
    submitting: false,
    error: null as string | null,
    submitMessage: null as string | null,
    hasMore: vi.fn(),
    load: vi.fn(),
    loadMore: vi.fn(),
    submit: vi.fn(),
    reset: vi.fn()
  }
}))

vi.mock('@/stores/auth', () => ({ useAuthStore: () => storeMocks.auth }))
vi.mock('@/stores/reviews', () => ({ useReviewStore: () => storeMocks.review }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ fullPath: '/products/7' }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

function setTitle(wrapper: VueWrapper, value: string): Promise<void> {
  return wrapper.findAllComponents(BaseInput)[0].find('input').setValue(value)
}

function setBody(wrapper: VueWrapper, value: string): Promise<void> {
  return wrapper.find('textarea').setValue(value)
}

describe('ProductReviews submit form', () => {
  beforeEach(() => {
    storeMocks.auth.isAuthenticated = true
    storeMocks.review.summary = null
    storeMocks.review.reviews = []
    storeMocks.review.total = 0
    storeMocks.review.eligibility = { can_review: true, reason: null }
    storeMocks.review.submitMessage = null
    storeMocks.review.hasMore.mockReturnValue(false)
    storeMocks.review.submit.mockResolvedValue({ success: true })
  })

  it('loads the reviews for the product on mount and shows the empty state', async () => {
    mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    expect(storeMocks.review.reset).toHaveBeenCalledTimes(1)
    expect(storeMocks.review.load).toHaveBeenCalledWith(7)
  })

  it('asks guests to sign in instead of rendering the form', async () => {
    storeMocks.auth.isAuthenticated = false
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('sign in')
    expect(wrapper.text()).toContain('No reviews yet')
  })

  it('explains why a signed-in customer cannot review', async () => {
    storeMocks.review.eligibility = { can_review: false, reason: 'NOT_PURCHASED' }
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.text()).toContain('Only customers who have purchased this product can review it.')
  })

  it('rejects an empty title without calling the store', async () => {
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    await setBody(wrapper, 'Lovely scent')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Please add a title.')
    expect(storeMocks.review.submit).not.toHaveBeenCalled()
  })

  it('rejects an empty review body without calling the store', async () => {
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    await setTitle(wrapper, 'Lovely')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Please write your review.')
    expect(storeMocks.review.submit).not.toHaveBeenCalled()
  })

  it('submits the rating, trimmed title and body, then resets the form', async () => {
    const wrapper = mount(ProductReviews, { props: { productId: '7' } })
    await flushAll()

    await wrapper.find('button[aria-label="Rate 3 star(s)"]').trigger('click')
    await setTitle(wrapper, '  Lovely scent  ')
    await setBody(wrapper, '  Lasts all day.  ')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(storeMocks.review.submit).toHaveBeenCalledWith('7', {
      rating: 3,
      title: 'Lovely scent',
      body: 'Lasts all day.'
    })
    expect((wrapper.findAllComponents(BaseInput)[0].find('input').element as unknown as { value: string }).value).toBe('')
    expect((wrapper.find('textarea').element as unknown as { value: string }).value).toBe('')
  })

  it('surfaces the store error message when the submission fails', async () => {
    storeMocks.review.submit.mockResolvedValue({ success: false, error: 'Purchase required' })
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    await setTitle(wrapper, 'Lovely')
    await setBody(wrapper, 'Great')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Purchase required')
    // The typed content survives so the customer can retry.
    expect((wrapper.findAllComponents(BaseInput)[0].find('input').element as unknown as { value: string }).value).toBe('Lovely')
  })

  it('falls back to a generic message when the failure has no message', async () => {
    storeMocks.review.submit.mockResolvedValue({ success: false })
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    await setTitle(wrapper, 'Lovely')
    await setBody(wrapper, 'Great')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Failed to submit the review')
  })

  it('shows the moderation confirmation message', async () => {
    storeMocks.review.submitMessage = 'Thank you! Your review is pending moderation and will appear once approved.'
    const wrapper = mount(ProductReviews, { props: { productId: 7 } })
    await flushAll()

    expect(wrapper.text()).toContain('Your review is pending moderation')
  })
})
