import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { inventoryApi } from '@/api/inventory'
import { productsApi, productVariantsApi } from '@/api/products'
import { purchasesApi } from '@/api/purchases'
import {
  attributeMovementQty,
  buildValuationRows,
  costBySkuFromPurchases,
  normalizeProductName,
  reorderQuantity,
  restockSuggestionRows,
  suggestionPrefillLines,
  useInventoryInsightsStore,
  valuationTotals
} from '@/stores/admin/inventoryInsightsStore'
import type {
  InventoryMovement,
  ProductList,
  ProductVariantList,
  PurchaseDetail,
  PurchaseList,
  RestockInsightReport
} from '@/api/types'

vi.mock('@/api/inventory', () => ({
  inventoryApi: { listMovements: vi.fn(), createMovement: vi.fn() }
}))

vi.mock('@/api/products', () => ({
  productsApi: { list: vi.fn(), restockInsight: vi.fn() },
  productVariantsApi: { list: vi.fn() }
}))

vi.mock('@/api/purchases', () => ({
  purchasesApi: { list: vi.fn(), getById: vi.fn() }
}))

function movement(label: string, quantity: number, id = 1): InventoryMovement {
  return {
    id,
    product_variant: label,
    quantity,
    movement_type: 'PURCHASE',
    reference_type: 'PURCHASE',
    reference_id: 1,
    created_at: '2026-12-01T10:00:00Z',
    created_by: 'staff'
  }
}

const variants = [
  { id: 11, sku: 'SKU-A', product: 'Abaya' },
  { id: 12, sku: 'SKU-B', product: 'Hijab' }
]

describe('stock valuation math', () => {
  it('aggregates signed movement quantities per variant SKU', () => {
    const movements = [
      movement('Abaya - SKU-A (Red/M)', 10, 1),
      movement('Abaya - SKU-A (Red/M)', -3, 2),
      movement('Hijab - SKU-B', 5, 3)
    ]

    const result = attributeMovementQty(movements, variants)
    expect(result.qtyBySku.get('SKU-A')).toBe(7)
    expect(result.qtyBySku.get('SKU-B')).toBe(5)
    expect(result.unattributed).toBe(0)
  })

  it('keeps unmatched movement quantity in an unattributed bucket', () => {
    const result = attributeMovementQty([movement('Mystery item', -4, 1), movement('SKU-A', 2, 2)], variants)
    expect(result.qtyBySku.get('SKU-A')).toBe(2)
    expect(result.unattributed).toBe(-4)
  })

  it('prefers the longest matching SKU when SKUs overlap', () => {
    const overlapping = [
      { id: 1, sku: 'SKU-A', product: 'A' },
      { id: 2, sku: 'SKU-A2', product: 'A2' }
    ]
    const result = attributeMovementQty([movement('x SKU-A2 y', 3, 1)], overlapping)
    expect(result.qtyBySku.get('SKU-A2')).toBe(3)
    expect(result.qtyBySku.get('SKU-A')).toBeUndefined()
    expect(result.unattributed).toBe(0)
  })

  it('takes the latest non-cancelled purchase cost per SKU', () => {
    const costs = costBySkuFromPurchases([
      { sku: 'SKU-A', unitCost: '100.00', purchaseDate: '2026-11-01', status: 'CONFIRMED' },
      { sku: 'SKU-A', unitCost: '120.00', purchaseDate: '2026-12-01', status: 'CONFIRMED' },
      { sku: 'SKU-A', unitCost: '1.00', purchaseDate: '2026-12-20', status: 'CANCELLED' },
      { sku: 'sku-b', unitCost: 40, purchaseDate: '2026-10-01', status: 'DRAFT' }
    ])

    expect(costs.get('SKU-A')).toBe(120)
    expect(costs.get('SKU-B')).toBe(40)
  })

  it('values rows as qty × cost and leaves missing costs unvalued', () => {
    const rows = buildValuationRows(
      variants,
      new Map([
        ['SKU-A', 7],
        ['SKU-B', 5]
      ]),
      new Map([['SKU-A', 100]])
    )

    expect(rows).toEqual([
      { variantId: 11, sku: 'SKU-A', product: 'Abaya', quantity: 7, unitCost: 100, value: 700 },
      { variantId: 12, sku: 'SKU-B', product: 'Hijab', quantity: 5, unitCost: null, value: null }
    ])

    const totals = valuationTotals(rows)
    expect(totals).toEqual({ totalValue: 700, valuedUnits: 7, unvaluedUnits: 5, unvaluedRows: 1 })
  })

  it('drops variants without stock and never values at zero cost', () => {
    const rows = buildValuationRows(variants, new Map(), new Map([['SKU-A', 0]]))
    // SKU-A has zero quantity (no movements) so it is not a stock row.
    expect(rows).toEqual([])
  })

  it('computes totals to two decimals', () => {
    const rows = buildValuationRows(
      [{ id: 1, sku: 'X', product: 'X' }],
      new Map([['X', 3]]),
      new Map([['X', 10.123]])
    )
    expect(rows[0].value).toBe(30.37)
    expect(valuationTotals(rows).totalValue).toBe(30.37)
  })
})

describe('reorder suggestions', () => {
  it('suggests units to cover the target days at the period rate', () => {
    // 30 sold in 30 days = 1/day; cover 14 days with 2 in stock → 12 more.
    expect(reorderQuantity({ soldUnits: 30, currentStock: 2, periodDays: 30, coverDays: 14 })).toBe(12)
  })

  it('never suggests a negative reorder and rounds up', () => {
    expect(reorderQuantity({ soldUnits: 5, currentStock: 50, periodDays: 30, coverDays: 14 })).toBe(0)
    // 1/day for 3 days = 3.2 target with 0 stock → 4 (ceil).
    expect(reorderQuantity({ soldUnits: 32, currentStock: 0, periodDays: 10, coverDays: 1 })).toBe(4)
  })

  it('maps the restock report into suggestion rows', () => {
    const report: RestockInsightReport = {
      period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
      cover_days: 14,
      products: [
        { product_name: 'Abaya', slug: 'abaya', sold_units: 30, current_stock: 2, days_of_cover: 2 }
      ]
    }

    expect(restockSuggestionRows(report)).toEqual([
      {
        productName: 'Abaya',
        slug: 'abaya',
        soldUnits: 30,
        currentStock: 2,
        daysOfCover: 2,
        suggestedQuantity: 12
      }
    ])
  })
})

describe('purchase prefill mapping', () => {
  it('seeds one line for the first variant with quantity and known cost', () => {
    const lines = suggestionPrefillLines({
      variants: [
        { id: 11, sku: 'SKU-A' },
        { id: 12, sku: 'SKU-B' }
      ],
      costs: new Map([['SKU-A', 100]]),
      quantity: 12
    })

    expect(lines).toEqual([
      { productId: 0, productVariantId: 11, sku: 'SKU-A', quantity: 12, unitCost: 100 }
    ])
  })

  it('falls back to unit cost 0 when no purchase cost is known', () => {
    const lines = suggestionPrefillLines({
      variants: [{ id: 11, sku: 'SKU-A' }],
      costs: new Map(),
      quantity: 5
    })
    expect(lines[0].unitCost).toBe(0)
  })

  it('seeds nothing when the product has no variant', () => {
    expect(suggestionPrefillLines({ variants: [], costs: new Map(), quantity: 5 })).toEqual([])
  })

  it('normalizes product names for matching', () => {
    expect(normalizeProductName('  Silk   Abaya ')).toBe('silk abaya')
  })
})

describe('inventory insights store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(productsApi.list).mockResolvedValue(page([]))
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([]))
    vi.mocked(inventoryApi.listMovements).mockResolvedValue(page([]))
    vi.mocked(purchasesApi.list).mockResolvedValue(page([]))
    vi.mocked(productsApi.restockInsight).mockResolvedValue({ success: true, data: restockReport() })
  })

  function page<T>(results: T[]): { count: number; next: null; previous: null; results: T[] } {
    return { count: results.length, next: null, previous: null, results }
  }

  function restockReport(): RestockInsightReport {
    return {
      period: { days: 30, start_date: '2026-11-30', end_date: '2026-12-29' },
      cover_days: 14,
      products: [
        { product_name: 'Abaya', slug: 'abaya', sold_units: 30, current_stock: 2, days_of_cover: 2 }
      ]
    }
  }

  const variantRow: ProductVariantList = {
    id: 11,
    product: 'Abaya',
    sku: 'SKU-A',
    color: 'Red',
    size: 'M',
    current_stock: 2
  }

  const productRow = {
    id: 101,
    name: 'Abaya',
    slug: 'abaya'
  } as unknown as ProductList

  const purchaseRow = { id: 7, status: 'CONFIRMED' } as unknown as PurchaseList

  const purchaseDetail = {
    id: 7,
    purchase_date: '2026-12-01',
    status: 'CONFIRMED',
    items: [
      {
        id: 1,
        product_variant: variantRow,
        quantity: 10,
        unit_cost: '100.00',
        line_total: '1000.00'
      }
    ]
  } as unknown as PurchaseDetail

  it('builds valuation rows from movements and purchase costs', async () => {
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([variantRow]))
    vi.mocked(productsApi.list).mockResolvedValue(page([productRow]))
    vi.mocked(inventoryApi.listMovements).mockResolvedValue(page([movement('Abaya - SKU-A', 20, 1)]))
    vi.mocked(purchasesApi.list).mockResolvedValue(page([purchaseRow]))
    vi.mocked(purchasesApi.getById).mockResolvedValue(purchaseDetail)

    const store = useInventoryInsightsStore()
    await store.fetchValuation()

    expect(store.valuationRows).toEqual([
      { variantId: 11, sku: 'SKU-A', product: 'Abaya', quantity: 20, unitCost: 100, value: 2000 }
    ])
    expect(store.valuation.totalValue).toBe(2000)
  })

  it('seeds purchase prefill lines for a suggestion', async () => {
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([variantRow]))
    vi.mocked(productsApi.list).mockResolvedValue(page([productRow]))
    vi.mocked(purchasesApi.list).mockResolvedValue(page([purchaseRow]))
    vi.mocked(purchasesApi.getById).mockResolvedValue(purchaseDetail)

    const store = useInventoryInsightsStore()
    await store.fetchValuation()
    await store.fetchRestock()

    expect(store.suggestions[0].suggestedQuantity).toBe(12)
    expect(store.suggestionLines(store.suggestions[0])).toEqual([
      { productId: 101, productVariantId: 11, sku: 'SKU-A', quantity: 12, unitCost: 100 }
    ])
  })

  it('refetches the restock insight when the cover target changes', async () => {
    const store = useInventoryInsightsStore()
    store.setCoverDays(21)
    await vi.waitFor(() => {
      expect(productsApi.restockInsight).toHaveBeenCalledWith({ days: 30, cover_days: 21 })
    })
    expect(store.coverDays).toBe(21)
  })
})
