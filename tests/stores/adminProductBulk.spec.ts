import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { productsApi } from '@/api/products'
import {
  blockedFromError,
  chunkProductIds,
  mergeBulkReports,
  normalizeBulkBrandResult,
  normalizeBulkDiscountRemoveResult,
  normalizeBulkDiscountResult,
  normalizeBulkWarrantyResult,
  useAdminProductStore
} from '@/stores/admin/productStore'
import { apiError } from '../helpers'
import type {
  CatalogPageResponse,
  ProductBulkBrandUpdateResult,
  ProductBulkDiscountRemoveResult,
  ProductBulkDiscountResult,
  ProductBulkWarrantyUpdateResult,
  ProductList
} from '@/api/types'

vi.mock('@/api/products', () => ({
  productsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    bulkUpdateBrand: vi.fn(),
    bulkUpdateWarranty: vi.fn(),
    bulkSetDiscount: vi.fn(),
    bulkRemoveDiscount: vi.fn(),
    setDiscount: vi.fn(),
    removeDiscount: vi.fn(),
    priceHistory: vi.fn()
  },
  productVariantsApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  brandsApi: { list: vi.fn() }
}))

function page<T>(results: T[]): CatalogPageResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

describe('bulk report normalisation', () => {
  it('maps the brand result with the current brand per row', () => {
    const result: ProductBulkBrandUpdateResult = {
      brand: { id: 3, name: 'Shapla' },
      dry_run: true,
      to_change: [
        { id: 1, name: 'A', current_brand: { id: 2, name: 'Old' } },
        { id: 2, name: 'B', current_brand: null }
      ],
      unchanged: [{ id: 3, name: 'C' }],
      updated: 0
    }

    const report = normalizeBulkBrandResult(result)
    expect(report.kind).toBe('brand')
    expect(report.dryRun).toBe(true)
    expect(report.toChange).toEqual([
      { id: 1, name: 'A', detail: 'Old' },
      { id: 2, name: 'B', detail: 'no brand' }
    ])
    expect(report.unchanged).toEqual([{ id: 3, name: 'C' }])
  })

  it('maps the warranty result with the current text per row', () => {
    const result: ProductBulkWarrantyUpdateResult = {
      warranty: '2 Years',
      dry_run: false,
      to_change: [
        { id: 1, name: 'A', current_warranty: '1 Year' },
        { id: 2, name: 'B', current_warranty: '' }
      ],
      unchanged: [],
      updated: 2
    }

    const report = normalizeBulkWarrantyResult(result)
    expect(report.updated).toBe(2)
    expect(report.toChange.map(row => row.detail)).toEqual(['1 Year', 'none'])
  })

  it('keeps the blocked rows of the discount result readable', () => {
    const result: ProductBulkDiscountResult = {
      dry_run: true,
      to_change: [{ id: 1, name: 'A' }],
      blocked: [
        { id: 2, name: 'B', reason: 'upcoming', message: 'Upcoming product' },
        { id: 3, name: 'C', reason: 'flat_too_high', message: 'Flat amount is not below the price' }
      ],
      updated: 0
    }

    const report = normalizeBulkDiscountResult(result)
    expect(report.blocked.map(row => row.reason)).toEqual(['upcoming', 'flat_too_high'])
    expect(report.toChange).toEqual([{ id: 1, name: 'A', detail: '' }])
  })

  it('maps the discount-remove result with its unchanged rows', () => {
    const result: ProductBulkDiscountRemoveResult = {
      dry_run: true,
      to_change: [{ id: 1, name: 'A' }],
      unchanged: [{ id: 2, name: 'B' }],
      updated: 0
    }

    const report = normalizeBulkDiscountRemoveResult(result)
    expect(report.kind).toBe('remove-discount')
    expect(report.unchanged).toEqual([{ id: 2, name: 'B' }])
  })
})

describe('chunkProductIds and mergeBulkReports', () => {
  it('splits ids into batches of at most 100', () => {
    expect(chunkProductIds([])).toEqual([])
    expect(chunkProductIds(Array.from({ length: 250 }, (_, index) => index + 1)).map(chunk => chunk.length))
      .toEqual([100, 100, 50])
  })

  it('concatenates rows and only keeps dryRun when every batch is a preview', () => {
    const merged = mergeBulkReports([
      { kind: 'brand', dryRun: true, toChange: [{ id: 1, name: 'A', detail: '' }], unchanged: [], blocked: [], updated: 0 },
      { kind: 'brand', dryRun: true, toChange: [{ id: 2, name: 'B', detail: '' }], unchanged: [{ id: 3, name: 'C' }], blocked: [], updated: 0 }
    ])
    expect(merged.dryRun).toBe(true)
    expect(merged.toChange.map(row => row.id)).toEqual([1, 2])
    expect(merged.updated).toBe(0)

    const applied = mergeBulkReports([
      { kind: 'warranty', dryRun: false, toChange: [], unchanged: [], blocked: [], updated: 2 },
      { kind: 'warranty', dryRun: true, toChange: [], unchanged: [], blocked: [], updated: 0 }
    ])
    expect(applied.dryRun).toBe(false)
    expect(applied.updated).toBe(2)
  })
})

describe('bulk action preview and apply', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(productsApi.list).mockResolvedValue(page([]) as CatalogPageResponse<ProductList>)
  })

  it('previews with dry_run true and does not refresh the list', async () => {
    const store = useAdminProductStore()
    vi.mocked(productsApi.bulkUpdateWarranty).mockResolvedValue({
      warranty: '2 Years',
      dry_run: true,
      to_change: [{ id: 1, name: 'A', current_warranty: '' }],
      unchanged: [],
      updated: 0
    })

    const report = await store.runBulkAction([1], { kind: 'warranty', warranty: '2 Years' }, true)

    expect(productsApi.bulkUpdateWarranty).toHaveBeenCalledWith({
      product_ids: [1],
      warranty: '2 Years',
      dry_run: true
    })
    expect(report?.dryRun).toBe(true)
    expect(report?.toChange).toEqual([{ id: 1, name: 'A', detail: 'none' }])
    expect(productsApi.list).not.toHaveBeenCalled()
  })

  it('batches long selections and merges the reports on apply', async () => {
    const store = useAdminProductStore()
    const ids = Array.from({ length: 150 }, (_, index) => index + 1)
    vi.mocked(productsApi.bulkRemoveDiscount)
      .mockResolvedValueOnce({
        dry_run: false,
        to_change: [{ id: 1, name: 'A' }],
        unchanged: [],
        updated: 1
      })
      .mockResolvedValueOnce({
        dry_run: false,
        to_change: [{ id: 101, name: 'B' }],
        unchanged: [],
        updated: 1
      })

    const report = await store.runBulkAction(ids, { kind: 'remove-discount' }, false)

    expect(productsApi.bulkRemoveDiscount).toHaveBeenCalledTimes(2)
    expect(productsApi.bulkRemoveDiscount).toHaveBeenNthCalledWith(1, {
      product_ids: ids.slice(0, 100),
      dry_run: false
    })
    expect(report?.updated).toBe(2)
    expect(report?.dryRun).toBe(false)
    // the applied run refreshes the product list
    expect(productsApi.list).toHaveBeenCalled()
  })

  it('surfaces the blocked rows of a refused bulk-set-discount', async () => {
    const store = useAdminProductStore()
    vi.mocked(productsApi.bulkSetDiscount).mockRejectedValue(
      apiError('One or more products cannot take this discount', {
        blocked: [{ id: 2, name: 'B', reason: 'upcoming', message: 'Upcoming product' }]
      })
    )

    const report = await store.runBulkAction(
      [2],
      {
        kind: 'set-discount',
        discount: { discount_type: 'PERCENTAGE', discount_value: '10' }
      },
      false
    )

    expect(report).toBeNull()
    expect(store.error).toBe('One or more products cannot take this discount')
    expect(store.bulkPreview?.blocked).toEqual([
      { id: 2, name: 'B', reason: 'upcoming', message: 'Upcoming product' }
    ])
    expect(productsApi.list).not.toHaveBeenCalled()
  })

  it('extracts blocked rows from both error shapes', () => {
    expect(blockedFromError(apiError('nope', { errors: { blocked: [{ id: 1, name: 'A' }] } }))).toEqual([
      { id: 1, name: 'A', reason: '', message: '' }
    ])
    expect(blockedFromError(apiError('nope', { detail: 'nope' }))).toEqual([])
  })
})

describe('price history', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('loads a page newest first and tracks pagination', async () => {
    const store = useAdminProductStore()
    vi.mocked(productsApi.priceHistory).mockResolvedValue({
      count: 21,
      next: 'next',
      previous: null,
      results: [
        { id: 9, price: '120.00', changed_at: '2026-12-29T10:00:00Z', changed_by: 'admin' },
        { id: 8, price: '100.00', changed_at: '2026-12-01T10:00:00Z', changed_by: 'admin' }
      ]
    })

    await store.fetchPriceHistory(5, 2, 20)

    expect(productsApi.priceHistory).toHaveBeenCalledWith(5, { page: 2, page_size: 20 })
    expect(store.priceHistory.map(entry => entry.id)).toEqual([9, 8])
    expect(store.priceHistoryPagination).toMatchObject({
      count: 21,
      page: 2,
      hasNext: true,
      hasPrevious: false
    })
  })
})
