import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { productsApi } from '@/api/products'
import { categoriesApi } from '@/api/categories'
import {
  DEFAULT_CATALOG_SORT,
  defaultCatalogQuery,
  parseCatalogQuery,
  parseCatalogSort,
  serializeCatalogQuery,
  useProductStore
} from '@/stores/products'
import type { PaginatedResponse } from '@/api/types'

vi.mock('@/api/products', () => ({
  productsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    attributeFacets: vi.fn()
  },
  productVariantsApi: {
    list: vi.fn()
  }
}))

vi.mock('@/api/categories', () => ({
  categoriesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    roots: vi.fn(),
    children: vi.fn(),
    priceRange: vi.fn()
  }
}))

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

describe('catalog sort parsing', () => {
  it('accepts every backend ordering key and rejects unknown ones', () => {
    for (const key of ['popularity', 'price_low', 'price_high', 'rating', 'latest', 'name_asc', 'name_desc']) {
      expect(parseCatalogSort(key)).toBe(key)
    }
    expect(parseCatalogSort('not-a-sort')).toBe(DEFAULT_CATALOG_SORT)
    expect(parseCatalogSort(undefined)).toBe(DEFAULT_CATALOG_SORT)
    expect(parseCatalogSort('')).toBe(DEFAULT_CATALOG_SORT)
  })

  it('reads the ordering URL key and falls back to the default', () => {
    expect(parseCatalogQuery({ ordering: 'price_low' }).query.sort).toBe('price_low')
    expect(parseCatalogQuery({ ordering: 'bogus' }).query.sort).toBe(DEFAULT_CATALOG_SORT)
    expect(parseCatalogQuery({}).query.sort).toBe(DEFAULT_CATALOG_SORT)
  })

  it('serialises only non-default sorts and round-trips', () => {
    const query = { ...defaultCatalogQuery(), search: 'shirt', sort: 'price_high' as const }
    const serialized = serializeCatalogQuery(query)

    expect(serialized).toEqual({ search: 'shirt', ordering: 'price_high' })
    expect(parseCatalogQuery(serialized).query).toEqual(query)

    const defaultSort = defaultCatalogQuery()
    expect(serializeCatalogQuery(defaultSort).ordering).toBeUndefined()
  })
})

describe('catalog query building', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(productsApi.list).mockResolvedValue(page([]))
    vi.mocked(productsApi.attributeFacets).mockResolvedValue([])
    vi.mocked(categoriesApi.priceRange).mockResolvedValue({ category_id: 1, min_price: 0, max_price: 0 })
    vi.mocked(productsApi.list).mockClear()
  })

  it('sends the sort as the ordering param on every fetch', async () => {
    const store = useProductStore()
    store.setQuery({ search: 'hijab', sort: 'price_low' })
    await store.refreshCatalog()

    expect(productsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'hijab', ordering: 'price_low' })
    )
    expect(productsApi.attributeFacets).toHaveBeenCalledWith(
      expect.objectContaining({ ordering: 'price_low' })
    )
  })

  it('defaults the ordering param to popularity and resets the page on query changes', async () => {
    const store = useProductStore()
    store.setQuery({ page: 4 })
    store.setQuery({ search: 'x' })

    expect(store.query.page).toBe(1)

    await store.refreshCatalog()
    expect(productsApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ ordering: 'popularity', page: 1 })
    )
  })
})
