import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { inventoryApi } from '@/api/inventory'
import { productVariantsApi } from '@/api/products'
import { useInventoryAdjustmentStore } from '@/stores/admin/inventoryAdjustmentStore'
import { apiError } from '../helpers'
import type { InventoryMovement, PaginatedResponse, ProductVariantList } from '@/api/types'

vi.mock('@/api/inventory', () => ({
  inventoryApi: { listMovements: vi.fn(), createMovement: vi.fn() }
}))

vi.mock('@/api/products', () => ({
  productVariantsApi: { list: vi.fn() }
}))

function movement(id: number): InventoryMovement {
  return {
    id,
    product_variant: 'SKU-1 (Red/M)',
    quantity: -5,
    movement_type: 'ADJUSTMENT',
    reference_type: 'MANUAL',
    reference_id: null,
    created_at: '2026-12-29T10:00:00Z',
    created_by: 'Staff One'
  }
}

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

describe('stock adjustment store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('posts an ADJUSTMENT/MANUAL movement with the signed quantity', async () => {
    vi.mocked(inventoryApi.createMovement).mockResolvedValue(movement(51))

    const store = useInventoryAdjustmentStore()
    const result = await store.adjustStock({ variantId: 7, quantity: -5 })

    expect(inventoryApi.createMovement).toHaveBeenCalledWith({
      product_variant_id: 7,
      quantity: -5,
      movement_type: 'ADJUSTMENT',
      reference_type: 'MANUAL',
      reference_id: null
    })
    expect(result.success).toBe(true)
    if (result.success) expect(result.movement.id).toBe(51)
  })

  it('refuses a zero or fractional quantity without calling the API', async () => {
    const store = useInventoryAdjustmentStore()

    const zero = await store.adjustStock({ variantId: 7, quantity: 0 })
    expect(zero.success).toBe(false)
    const fractional = await store.adjustStock({ variantId: 7, quantity: -1.5 })
    expect(fractional.success).toBe(false)
    expect(inventoryApi.createMovement).not.toHaveBeenCalled()
  })

  it('surfaces API failures as formatted errors', async () => {
    vi.mocked(inventoryApi.createMovement).mockRejectedValue(
      apiError('nope', { errors: { quantity: ['Ensure this value is less than or equal to 0.'] } }, 400)
    )

    const store = useInventoryAdjustmentStore()
    const result = await store.adjustStock({ variantId: 7, quantity: -5 })

    expect(result.success).toBe(false)
    expect(store.error).toBe('Ensure this value is less than or equal to 0.')
  })

  it('maps variant picker options with live stock', async () => {
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([
      { id: 7, product: 'Widget', sku: 'SKU-1', color: 'Red', size: 'M', current_stock: 12 } as ProductVariantList
    ]))

    const store = useInventoryAdjustmentStore()
    await store.fetchVariantOptions('wid')

    expect(productVariantsApi.list).toHaveBeenCalledWith(expect.objectContaining({ search: 'wid' }))
    expect(store.variantOptions).toEqual([
      { value: 7, label: 'Widget — SKU-1 (Red/M) · 12 in stock', sku: 'SKU-1', stock: 12 }
    ])
  })
})
