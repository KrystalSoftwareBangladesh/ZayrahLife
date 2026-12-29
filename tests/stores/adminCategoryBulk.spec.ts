import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { categoriesApi } from '@/api/categories'
import {
  chunkBulkIds,
  mergeBulkDeleteReports,
  useCategoryStore
} from '@/stores/admin/categoryStore'
import { apiError } from '../helpers'
import type {
  CategoryBulkDeleteResponse,
  PaginatedResponse,
  Category
} from '@/api/types'

vi.mock('@/api/categories', () => ({
  categoriesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    importCategories: vi.fn(),
    bulkDelete: vi.fn()
  }
}))

const mockedBulkDelete = vi.mocked(categoriesApi.bulkDelete)

function report(overrides: Partial<CategoryBulkDeleteResponse> = {}): CategoryBulkDeleteResponse {
  return {
    dry_run: true,
    deleted: [],
    skipped: [],
    not_found: [],
    deleted_count: 0,
    skipped_count: 0,
    ...overrides
  }
}

function emptyPage(): PaginatedResponse<Category> {
  return { count: 0, next: null, previous: null, results: [] }
}

describe('chunkBulkIds', () => {
  it('splits ids into batches of at most 100', () => {
    expect(chunkBulkIds([])).toEqual([])
    expect(chunkBulkIds([1, 2, 3])).toEqual([[1, 2, 3]])
    expect(chunkBulkIds(Array.from({ length: 100 }, (_, index) => index + 1))).toHaveLength(1)

    const chunks = chunkBulkIds(Array.from({ length: 250 }, (_, index) => index + 1))
    expect(chunks.map(chunk => chunk.length)).toEqual([100, 100, 50])
    expect(chunks[0][0]).toBe(1)
    expect(chunks[2][49]).toBe(250)
  })

  it('honours a custom batch size', () => {
    expect(chunkBulkIds([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })
})

describe('mergeBulkDeleteReports', () => {
  it('concatenates rows, sums counts and keeps dry_run only when no run wrote', () => {
    const merged = mergeBulkDeleteReports([
      report({
        deleted: [{ id: 1, name: 'A' }],
        skipped: [{ id: 2, name: 'B', reasons: { products: 'Has products' } }],
        not_found: [9],
        deleted_count: 1,
        skipped_count: 1
      }),
      report({
        dry_run: false,
        deleted: [{ id: 3, name: 'C' }],
        deleted_count: 1,
        skipped_count: 0
      })
    ])

    expect(merged.dry_run).toBe(false)
    expect(merged.deleted.map(item => item.id)).toEqual([1, 3])
    expect(merged.skipped.map(item => item.id)).toEqual([2])
    expect(merged.not_found).toEqual([9])
    expect(merged.deleted_count).toBe(2)
    expect(merged.skipped_count).toBe(1)
  })
})

describe('category bulk-delete preview and apply', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(categoriesApi.list).mockResolvedValue(emptyPage())
    vi.mocked(categoriesApi.delete).mockResolvedValue(undefined)
  })

  it('previews with dry_run true and merges the batch reports', async () => {
    const store = useCategoryStore()
    const ids = Array.from({ length: 150 }, (_, index) => index + 1)
    mockedBulkDelete
      .mockResolvedValueOnce(report({ deleted: [{ id: 1, name: 'A' }], deleted_count: 1 }))
      .mockResolvedValueOnce(report({ deleted: [{ id: 101, name: 'B' }], deleted_count: 1 }))

    const result = await store.previewBulkDelete(ids)

    expect(mockedBulkDelete).toHaveBeenCalledTimes(2)
    expect(mockedBulkDelete).toHaveBeenNthCalledWith(1, {
      ids: ids.slice(0, 100),
      dry_run: true
    })
    expect(mockedBulkDelete).toHaveBeenNthCalledWith(2, {
      ids: ids.slice(100),
      dry_run: true
    })
    expect(result?.dry_run).toBe(true)
    expect(result?.deleted_count).toBe(2)
    expect(store.bulkDeleteReport?.deleted.map(item => item.id)).toEqual([1, 101])
  })

  it('applies with dry_run false, stores the report and refreshes the list', async () => {
    const store = useCategoryStore()
    mockedBulkDelete.mockResolvedValueOnce(
      report({ dry_run: false, deleted: [{ id: 7, name: 'A' }], deleted_count: 1 })
    )

    const result = await store.applyBulkDelete([7])

    expect(mockedBulkDelete).toHaveBeenCalledWith({ ids: [7], dry_run: false })
    expect(result?.dry_run).toBe(false)
    expect(store.bulkDeleteReport?.deleted_count).toBe(1)
    expect(categoriesApi.list).toHaveBeenCalled()
  })

  it('surfaces the API message when the preview fails', async () => {
    const store = useCategoryStore()
    mockedBulkDelete.mockRejectedValueOnce(apiError('No permission to delete categories'))

    const result = await store.previewBulkDelete([1])

    expect(result).toBeNull()
    expect(store.error).toBe('No permission to delete categories')
    expect(store.bulkDeleteReport).toBeNull()
  })
})
