import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { competitorsApi, productLinksApi, priceComparisonApi } from '@/api/priceWatch'
import { useAdminPriceWatchStore } from '@/stores/admin/priceWatchStore'
import {
  mapComparison,
  mapSnapshot,
  normalizeMoney,
  useAdminPriceWatchComparisonStore
} from '@/stores/admin/priceWatchComparisonStore'
import { apiError, flushAll } from '../helpers'
import type {
  PaginatedResponse,
  PriceComparison,
  PriceWatchCompetitor,
  PriceWatchProductLink,
  PriceWatchSnapshot
} from '@/api/types'

vi.mock('@/api/priceWatch', () => ({
  competitorsApi: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
  productLinksApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    refresh: vi.fn(),
    snapshots: vi.fn()
  },
  priceComparisonApi: { getForProduct: vi.fn() }
}))

vi.mock('@/api/products', () => ({
  productsApi: { list: vi.fn() }
}))

function competitor(id: number): PriceWatchCompetitor {
  return {
    id,
    name: `Competitor ${id}`,
    website: `https://competitor${id}.example`,
    fetcher_type: 'DIRECT_HTTP',
    is_active: true
  }
}

function snapshot(id: number, overrides: Partial<PriceWatchSnapshot> = {}): PriceWatchSnapshot {
  return {
    id,
    link: 7,
    price: '250.00',
    regular_price: '300.00',
    currency: 'BDT',
    status: 'OK',
    http_status: 200,
    error_message: null,
    fetched_at: '2026-12-29T10:00:00Z',
    ...overrides
  }
}

function link(id: number, overrides: Partial<PriceWatchProductLink> = {}): PriceWatchProductLink {
  return {
    id,
    product: { id: 1, name: 'Widget', slug: 'widget' },
    competitor: competitor(2),
    url: 'https://competitor2.example/widget',
    is_active: true,
    latest_snapshot: snapshot(11),
    created_at: '2026-12-01T10:00:00Z',
    ...overrides
  }
}

function page<T>(results: T[], count = results.length, hasNext = false): PaginatedResponse<T> {
  return { count, next: hasNext ? 'next' : null, previous: null, results }
}

describe('price watch store mapping', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('maps the competitor list and pagination', async () => {
    vi.mocked(competitorsApi.list).mockResolvedValue(page([competitor(1)], 30, true))

    const store = useAdminPriceWatchStore()
    await store.fetchCompetitors({ search: 'comp', is_active: true })

    expect(competitorsApi.list).toHaveBeenCalledWith(expect.objectContaining({
      search: 'comp',
      is_active: true,
      page: 1
    }))
    expect(store.competitors).toHaveLength(1)
    expect(store.competitorsPagination.count).toBe(30)
    expect(store.competitorsPagination.hasNext).toBe(true)
  })

  it('surfaces a formatted error when a competitor fails to save', async () => {
    vi.mocked(competitorsApi.create).mockRejectedValue(
      apiError('Bad', { errors: { name: ['A competitor with this name already exists.'] } }, 400)
    )

    const store = useAdminPriceWatchStore()
    const result = await store.saveCompetitor({
      name: 'Competitor 1',
      website: 'https://competitor1.example',
      fetcher_type: 'DIRECT_HTTP',
      is_active: true
    })

    expect(result).toEqual({ success: false, error: 'A competitor with this name already exists.' })
    expect(store.competitorsError).toBe('A competitor with this name already exists.')
  })

  it('keeps a missing latest snapshot missing — never 0', async () => {
    vi.mocked(productLinksApi.list).mockResolvedValue(
      page([link(5, { latest_snapshot: null })])
    )

    const store = useAdminPriceWatchStore()
    await store.fetchLinks({ competitor: 2 })

    const row = store.links[0]
    expect(row.latest_snapshot).toBeNull()
    // The page renders `row.latest_snapshot?.price ?? null` → `—`.
    expect(row.latest_snapshot?.price ?? null).toBeNull()
  })

  it('records a link URL only (no fetch) and reports refresh as queued', async () => {
    vi.mocked(productLinksApi.create).mockResolvedValue(link(6))
    vi.mocked(productLinksApi.list).mockResolvedValue(page([link(6)]))
    vi.mocked(productLinksApi.refresh).mockResolvedValue({ link: 6, status: 'queued' })

    const store = useAdminPriceWatchStore()
    const saved = await store.saveLink({ product: 1, competitor: 2, url: 'https://competitor2.example/widget', is_active: true })
    expect(saved.success).toBe(true)
    expect(productLinksApi.create).toHaveBeenCalledWith({
      product: 1,
      competitor: 2,
      url: 'https://competitor2.example/widget',
      is_active: true
    })

    const refreshed = await store.refreshLink(6)
    expect(refreshed.success).toBe(true)
    expect(refreshed.result?.status).toBe('queued')
  })

  it('formats refresh failures without inventing a queued result', async () => {
    vi.mocked(productLinksApi.refresh).mockRejectedValue(apiError('nope', { detail: 'Not allowed.' }, 403))

    const store = useAdminPriceWatchStore()
    const refreshed = await store.refreshLink(9)

    expect(refreshed.success).toBe(false)
    expect(refreshed.error).toBe('Not allowed.')
    expect(refreshed.result).toBeUndefined()
  })
})

describe('price comparison mapping', () => {
  it('normalizeMoney keeps real zeroes and maps missing values to null', () => {
    expect(normalizeMoney(null)).toBeNull()
    expect(normalizeMoney(undefined)).toBeNull()
    expect(normalizeMoney('')).toBeNull()
    expect(normalizeMoney('  ')).toBeNull()
    expect(normalizeMoney(Number.NaN)).toBeNull()
    expect(normalizeMoney(0)).toBe(0)
    expect(normalizeMoney('0')).toBe('0')
    expect(normalizeMoney('250.00')).toBe('250.00')
    expect(normalizeMoney(12.5)).toBe(12.5)
  })

  it('keeps missing prices missing and deltas untouched', () => {
    const payload: PriceComparison = {
      product_id: 3,
      product_name: 'Widget',
      product_slug: 'widget',
      our_price: '100.00',
      competitors: [
        {
          competitor_id: 1,
          competitor: 'Cheap Shop',
          link_id: 11,
          url: 'https://cheap.example/widget',
          status: 'NO_PRICE',
          price: null,
          regular_price: null,
          currency: 'BDT',
          http_status: 200,
          fetched_at: '2026-12-29T10:00:00Z',
          is_stale: false,
          is_paused: false,
          delta: null,
          delta_percent: null
        },
        {
          competitor_id: 2,
          competitor: 'Other Shop',
          link_id: 12,
          url: 'https://other.example/widget',
          status: 'OK',
          price: '90.50',
          regular_price: '95.00',
          currency: 'BDT',
          http_status: 200,
          fetched_at: '2026-12-29T10:00:00Z',
          is_stale: true,
          is_paused: true,
          delta: '-9.50',
          delta_percent: '-9.50'
        }
      ]
    }

    const view = mapComparison(payload)

    expect(view.ourPrice).toBe('100.00')
    // A missing price renders as `—` — it is never coerced to 0.
    expect(view.competitors[0].price).toBeNull()
    expect(view.competitors[0].delta).toBeNull()
    // Backend-computed deltas pass through exactly as returned.
    expect(view.competitors[1].delta).toBe('-9.50')
    expect(view.competitors[1].deltaPercent).toBe('-9.50')
    expect(view.competitors[1].isStale).toBe(true)
    expect(view.competitors[1].isPaused).toBe(true)
    expect(view.competitors[1].status).toBe('OK')
    expect(view.competitors[0].status).toBe('NO_PRICE')
  })

  it('maps a missing our_price to null', () => {
    const view = mapComparison({
      product_id: 3,
      product_name: 'Widget',
      product_slug: 'widget',
      our_price: null,
      competitors: []
    })
    expect(view.ourPrice).toBeNull()
    expect(view.competitors).toEqual([])
  })

  it('maps snapshots with missing prices kept as null', () => {
    const mapped = mapSnapshot(snapshot(1, { price: null, status: 'BLOCKED', error_message: '403' }))
    expect(mapped.price).toBeNull()
    expect(mapped.status).toBe('BLOCKED')
    expect(mapped.errorMessage).toBe('403')
  })
})

describe('price watch insight store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads a comparison and preserves null prices', async () => {
    vi.mocked(priceComparisonApi.getForProduct).mockResolvedValue({
      product_id: 3,
      product_name: 'Widget',
      product_slug: 'widget',
      our_price: '100.00',
      competitors: [
        {
          competitor_id: 1,
          competitor: 'Cheap Shop',
          link_id: 11,
          url: 'https://cheap.example/widget',
          status: 'OK',
          price: null,
          regular_price: null,
          currency: 'BDT',
          http_status: 200,
          fetched_at: null,
          is_stale: true,
          is_paused: false,
          delta: null,
          delta_percent: null
        }
      ]
    })

    const store = useAdminPriceWatchComparisonStore()
    await store.fetchComparison(3)

    expect(store.comparison?.productId).toBe(3)
    expect(store.comparison?.competitors[0].price).toBeNull()
    expect(store.comparison?.competitors[0].fetchedAt).toBeNull()
  })

  it('clears the comparison and surfaces the API error on failure', async () => {
    vi.mocked(priceComparisonApi.getForProduct).mockRejectedValue(apiError('nope', { detail: 'Not found.' }, 404))

    const store = useAdminPriceWatchComparisonStore()
    await store.fetchComparison(3)

    expect(store.comparison).toBeNull()
    expect(store.comparisonError).toBe('Not found.')
  })

  it('appends snapshot history pages (newest first order comes from the API)', async () => {
    vi.mocked(productLinksApi.snapshots)
      .mockResolvedValueOnce(page([snapshot(2), snapshot(1)], 3, true))
      .mockResolvedValueOnce(page([snapshot(3)], 3, false))

    const store = useAdminPriceWatchComparisonStore()
    await store.fetchSnapshots(7)

    expect(store.snapshots.map(item => item.id)).toEqual([2, 1])
    expect(store.snapshotsState.hasNext).toBe(true)

    store.loadMoreSnapshots()
    await flushAll()

    expect(productLinksApi.snapshots).toHaveBeenLastCalledWith(7, expect.objectContaining({ page: 2 }))
    expect(store.snapshots.map(item => item.id)).toEqual([2, 1, 3])
    expect(store.snapshotsState.hasNext).toBe(false)
  })
})
