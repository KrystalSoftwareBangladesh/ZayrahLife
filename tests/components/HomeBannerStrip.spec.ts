import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import HomeBannerStrip from '@/components/home/HomeBannerStrip.vue'
import type { BannerDisplay, BannerPlacement, PaginatedResponse } from '@/api/types'

/**
 * Component tests round 2 (issue #180): the storefront banner strip.
 * The banners API is mocked; BannerCard is stubbed to a marker so the specs
 * stay focused on placement picking, the visibility window and the ordering.
 */

const holder = vi.hoisted(() => ({
  list: vi.fn(),
  listPublic: vi.fn()
}))

vi.mock('@/api/banners', () => ({
  bannersApi: { listPublic: holder.listPublic },
  placementsApi: { list: holder.list }
}))

const BannerCardStub = {
  name: 'BannerCard',
  props: ['banner', 'hero'],
  template: '<div class="banner-stub">{{ banner.title }}{{ hero ? " (hero)" : "" }}</div>'
}

function placement(overrides: Partial<BannerPlacement> = {}): BannerPlacement {
  return {
    id: 1,
    name: 'Home Hero',
    code: 'home-hero',
    is_active: true,
    ...overrides
  } as BannerPlacement
}

function banner(overrides: Partial<BannerDisplay> = {}): BannerDisplay {
  return {
    id: 1,
    title: 'Season Sale',
    image: '/img/1.png',
    is_active: true,
    display_order: 1,
    ...overrides
  } as BannerDisplay
}

function pageOf<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

function mountStrip(props: { placementCode?: string } = {}) {
  return mount(HomeBannerStrip, {
    props,
    global: { stubs: { BannerCard: BannerCardStub } }
  })
}

describe('HomeBannerStrip', () => {
  beforeEach(() => {
    holder.list.mockResolvedValue(pageOf([placement()]))
    holder.listPublic.mockResolvedValue([
      banner({ id: 1, title: 'Second', display_order: 2 }),
      banner({ id: 2, title: 'First', display_order: 1 })
    ])
  })

  it('renders the home placement banners sorted by display order', async () => {
    const wrapper = mountStrip()
    await flushPromises()

    expect(holder.listPublic).toHaveBeenCalledWith({ placement: 1, is_active: true, page_size: 50 })
    const cards = wrapper.findAll('.banner-stub')
    expect(cards.map(card => card.text())).toEqual(['First', 'Second'])
    // More than one banner: grid layout, no hero.
    expect(cards[0]!.text()).not.toContain('(hero)')
  })

  it('marks a single banner as the hero', async () => {
    holder.listPublic.mockResolvedValue([banner({ title: 'Only' })])
    const wrapper = mountStrip()
    await flushPromises()

    expect(wrapper.findAll('.banner-stub')).toHaveLength(1)
    expect(wrapper.text()).toContain('Only (hero)')
  })

  it('stays hidden when no placement matches the home page', async () => {
    holder.list.mockResolvedValue(pageOf([
      placement({ id: 2, name: 'Footer strip', code: 'footer-strip' })
    ]))
    const wrapper = mountStrip()
    await flushPromises()

    expect(holder.listPublic).not.toHaveBeenCalled()
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('prefers the exact placement code over a name match', async () => {
    holder.list.mockResolvedValue(pageOf([
      placement({ id: 2, name: 'Something about Home', code: 'promo-home' }),
      placement({ id: 7, name: 'Main', code: 'home-hero' })
    ]))
    const wrapper = mountStrip()
    await flushPromises()

    expect(holder.listPublic).toHaveBeenCalledWith(expect.objectContaining({ placement: 7 }))
    expect(wrapper.find('.banner-stub').exists()).toBe(true)
  })

  it('falls back to the requested code only when it exists', async () => {
    const wrapper = mountStrip({ placementCode: 'SECONDARY' })
    await flushPromises()
    expect(holder.listPublic).toHaveBeenCalledWith(expect.objectContaining({ placement: 1 }))
    expect(wrapper.find('.banner-stub').exists()).toBe(true)

    // No secondary placement and no home-ish name: hidden.
    holder.list.mockResolvedValue(pageOf([]))
    const hidden = mountStrip({ placementCode: 'SECONDARY' })
    await flushPromises()
    expect(hidden.find('section').exists()).toBe(false)
  })

  it('drops inactive and out-of-window banners', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString()
    const expired = new Date(Date.now() - 86_400_000).toISOString()
    holder.listPublic.mockResolvedValue([
      banner({ id: 1, title: 'Off', is_active: false, display_order: 1 }),
      banner({ id: 2, title: 'Future', start_at: future, display_order: 2 }),
      banner({ id: 3, title: 'Expired', end_at: expired, display_order: 3 }),
      banner({ id: 4, title: 'Visible', display_order: 4 })
    ])
    const wrapper = mountStrip()
    await flushPromises()

    // Only the live banner survives the filter — and it becomes the hero.
    expect(wrapper.findAll('.banner-stub').map(card => card.text())).toEqual(['Visible (hero)'])
  })

  it('hides itself when the API fails — banners must never break the page', async () => {
    holder.list.mockRejectedValue(new Error('500'))
    const wrapper = mountStrip()
    await flushPromises()

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
