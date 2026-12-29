import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { campaignsApi } from '@/api/campaigns'
import { productsApi } from '@/api/products'
import { bannersApi } from '@/api/banners'
import type {
  BannerDisplay,
  CampaignPublicDetail,
  PaginatedResponse,
  ProductList
} from '@/api/types'
import { useCampaignsStore } from '@/stores/campaigns'
import { apiError } from '../helpers'

vi.mock('@/api/campaigns', () => ({
  campaignsApi: {
    listLive: vi.fn(),
    getPublic: vi.fn()
  }
}))

vi.mock('@/api/products', () => ({
  productsApi: {
    list: vi.fn()
  }
}))

vi.mock('@/api/banners', () => ({
  bannersApi: {
    listPublic: vi.fn(),
    listDisplayByIds: vi.fn()
  }
}))

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

function campaign(overrides: Partial<CampaignPublicDetail> = {}): CampaignPublicDetail {
  return {
    id: 1,
    name: 'Eid Sale',
    slug: 'eid-sale',
    start_at: '2026-12-01T00:00:00Z',
    ends_at: '2026-12-31T00:00:00Z',
    description: 'Season offer',
    discount_type: 'PERCENTAGE',
    discount_value: '10.00',
    cms_page: null,
    banner_ids: [7, 8],
    server_time: '2026-12-10T10:00:00Z',
    ...overrides
  }
}

function banner(id: number, overrides: Partial<BannerDisplay> = {}): BannerDisplay {
  return {
    id,
    title: `Banner ${id}`,
    subtitle: '',
    image: `/banners/${id}.jpg`,
    mobile_image: null,
    cta_text: '',
    cta_url: '',
    display_order: id,
    ...overrides
  }
}

function product(overrides: Partial<ProductList> = {}): ProductList {
  return {
    id: 11,
    name: 'Linen Shirt',
    slug: 'linen-shirt',
    category: 'Clothing',
    current_selling_price: '100.00',
    ...overrides
  }
}

describe('campaign landing', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('loads the landing, its linked banners and the server-catalog campaign products', async () => {
    vi.mocked(campaignsApi.getPublic).mockResolvedValue(campaign())
    vi.mocked(productsApi.list).mockResolvedValue(page([product({ id: 11, name: 'Linen Shirt' })]))
    vi.mocked(bannersApi.listDisplayByIds).mockResolvedValue([banner(7), banner(8)])

    const store = useCampaignsStore()
    await store.fetchCampaign('eid-sale')

    expect(campaignsApi.getPublic).toHaveBeenCalledWith('eid-sale')
    expect(productsApi.list).toHaveBeenCalledWith({ campaign: 'eid-sale', page: 1, page_size: 100 })
    expect(store.current?.slug).toBe('eid-sale')
    expect(bannersApi.listDisplayByIds).toHaveBeenCalledWith([7, 8])
    expect(store.banners.map(row => row.id)).toEqual([7, 8])
    expect(store.products.map(row => row.name)).toEqual(['Linen Shirt'])
    expect(store.loading).toBe(false)
    expect(store.error).toBeNull()
    expect(store.notFound).toBe(false)
  })

  it('keeps a banner problem decorative: no error state and no banner rows', async () => {
    vi.mocked(campaignsApi.getPublic).mockResolvedValue(campaign())
    vi.mocked(productsApi.list).mockResolvedValue(page([product()]))
    vi.mocked(bannersApi.listDisplayByIds).mockRejectedValue(new Error('network down'))

    const store = useCampaignsStore()
    await store.fetchCampaign('eid-sale')

    expect(store.banners).toEqual([])
    expect(store.products).toHaveLength(1)
    expect(store.error).toBeNull()
  })

  it('surfaces a product-list failure but keeps the landing loaded', async () => {
    vi.mocked(campaignsApi.getPublic).mockResolvedValue(campaign())
    vi.mocked(productsApi.list).mockRejectedValue(apiError('Server error', undefined, 500))
    vi.mocked(bannersApi.listDisplayByIds).mockResolvedValue([banner(7)])

    const store = useCampaignsStore()
    await store.fetchCampaign('eid-sale')

    expect(store.current?.slug).toBe('eid-sale')
    expect(store.banners.map(row => row.id)).toEqual([7])
    expect(store.error).toBe('Server error')
    expect(store.loading).toBe(false)
  })

  it('marks a closed or unknown campaign as not available and skips the lookups', async () => {
    vi.mocked(campaignsApi.getPublic).mockRejectedValue(apiError('No Campaign matches the given query.', undefined, 404))

    const store = useCampaignsStore()
    await store.fetchCampaign('gone')

    expect(store.notFound).toBe(true)
    expect(store.current).toBeNull()
    expect(store.products).toEqual([])
    expect(store.banners).toEqual([])
    expect(productsApi.list).not.toHaveBeenCalled()
    expect(bannersApi.listDisplayByIds).not.toHaveBeenCalled()
  })

  it('resetCurrent clears the landing, its products and banners', async () => {
    vi.mocked(campaignsApi.getPublic).mockResolvedValue(campaign())
    vi.mocked(productsApi.list).mockResolvedValue(page([product()]))
    vi.mocked(bannersApi.listDisplayByIds).mockResolvedValue([banner(7)])

    const store = useCampaignsStore()
    await store.fetchCampaign('eid-sale')
    store.resetCurrent()

    expect(store.current).toBeNull()
    expect(store.products).toEqual([])
    expect(store.banners).toEqual([])
    expect(store.loading).toBe(false)
  })
})
