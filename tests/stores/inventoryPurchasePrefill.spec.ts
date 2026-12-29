import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePurchaseStore, type PurchasePrefillLine } from '@/stores/admin/purchaseStore'

vi.mock('@/api/purchases', () => ({
  purchasesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    confirm: vi.fn(),
    cancel: vi.fn()
  }
}))

vi.mock('@/api/products', () => ({
  productsApi: { list: vi.fn() },
  productVariantsApi: { list: vi.fn() }
}))

function line(overrides: Partial<PurchasePrefillLine> = {}): PurchasePrefillLine {
  return {
    productId: 101,
    productVariantId: 11,
    sku: 'SKU-A',
    quantity: 12,
    unitCost: 100,
    ...overrides
  }
}

describe('purchase form prefill (issue #187)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('stores seeded lines and hands them out exactly once', () => {
    const store = usePurchaseStore()
    store.setPurchasePrefill([line()])

    expect(store.takePurchasePrefill()).toEqual([line()])
    expect(store.takePurchasePrefill()).toBeNull()
  })

  it('copies the lines so callers cannot mutate the seed', () => {
    const store = usePurchaseStore()
    const seed = [line()]
    store.setPurchasePrefill(seed)
    seed[0].quantity = 999

    expect(store.takePurchasePrefill()?.[0].quantity).toBe(12)
  })

  it('drops invalid lines and clears the seed when nothing is left', () => {
    const store = usePurchaseStore()
    store.setPurchasePrefill([
      line({ productVariantId: 0 }),
      line({ quantity: 0 }),
      line({ productVariantId: 0, quantity: -2 })
    ])

    expect(store.takePurchasePrefill()).toBeNull()
  })

  it('keeps only the valid lines of a mixed seed', () => {
    const store = usePurchaseStore()
    store.setPurchasePrefill([line({ productVariantId: 0 }), line({ sku: 'SKU-B' })])

    expect(store.takePurchasePrefill()).toEqual([line({ sku: 'SKU-B' })])
  })

  it('clears an outstanding seed without consuming it', () => {
    const store = usePurchaseStore()
    store.setPurchasePrefill([line()])
    store.clearPurchasePrefill()

    expect(store.takePurchasePrefill()).toBeNull()
  })
})
