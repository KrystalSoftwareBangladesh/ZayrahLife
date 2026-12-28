import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { productsApi, productVariantsApi } from '@/api/products'
import type {
  PaginatedResponse,
  ProductDetail,
  ProductList,
  ProductVariantList
} from '@/api/types'
import { useProductStore } from '@/stores/products'
import { apiError } from '../helpers'

vi.mock('@/api/products', () => ({
  productsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  },
  productVariantsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  }
}))

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

function productList(overrides: Partial<ProductList> = {}): ProductList {
  return {
    id: 1,
    name: 'Linen Shirt',
    category: 'Clothing',
    current_selling_price: '100.00',
    ...overrides
  }
}

function detail(overrides: Partial<ProductDetail> = {}): ProductDetail {
  return {
    id: 9,
    name: 'Linen Shirt',
    category: 'Clothing',
    current_selling_price: '100.00',
    price_histories: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    is_active: true,
    deleted_at: null,
    created_by: null,
    updated_by: null,
    ...overrides
  }
}

function variant(overrides: Partial<ProductVariantList> = {}): ProductVariantList {
  return {
    id: 101,
    product: 'Linen Shirt',
    sku: 'SKU-1',
    color: 'Red',
    size: 'L',
    current_stock: 3,
    ...overrides
  }
}

async function fetchOne(product: ProductList, variants: ProductVariantList[] = []) {
  const store = useProductStore()
  vi.mocked(productsApi.list).mockResolvedValue(page([product]))
  vi.mocked(productVariantsApi.list).mockResolvedValue(page(variants))
  // Force: several fixtures are mapped in one test against a fresh mock.
  await store.fetchProducts(true)
  return store.products[0]
}

describe('product mapping', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([]))
  })

  it('keeps the regular price when no discount applies', async () => {
    const plain = await fetchOne(productList({ current_selling_price: '50.00', price: '50.00' }))
    expect(plain).toMatchObject({ price: 50, originalPrice: null, isOnSale: false, discountPercent: null })

    // An explicit is_on_sale=false wins even over a lower effective price.
    const forcedOff = await fetchOne(productList({ current_selling_price: '50.00', price: '40.00', is_on_sale: false }))
    expect(forcedOff).toMatchObject({ price: 50, originalPrice: null, isOnSale: false })
  })

  it('maps price/originalPrice discount semantics', async () => {
    const computed = await fetchOne(productList({ current_selling_price: '100.00', effective_price: '70.00' }))
    expect(computed).toMatchObject({
      price: 70,
      originalPrice: 100,
      isOnSale: true,
      discountPercent: 30,
      discountEndsAt: null
    })

    const declared = await fetchOne(productList({
      current_selling_price: '100.00',
      effective_price: '70.00',
      discount_percent: 25,
      discount_ends_at: '2026-03-01T00:00:00Z'
    }))
    // The backend's own percent wins; the campaign end date is carried over.
    expect(declared).toMatchObject({
      price: 70,
      originalPrice: 100,
      discountPercent: 25,
      discountEndsAt: '2026-03-01T00:00:00Z'
    })

    // `price` alone is the effective price when no effective_price is sent.
    const legacy = await fetchOne(productList({ current_selling_price: '100.00', price: '80.00' }))
    expect(legacy).toMatchObject({ price: 80, originalPrice: 100, isOnSale: true, discountPercent: 20 })

    // Numeric strings from the API are parsed into numbers.
    const fractional = await fetchOne(productList({ current_selling_price: '199.99', effective_price: '149.99' }))
    expect(fractional).toMatchObject({ price: 149.99, originalPrice: 199.99 })
  })

  it('resolves images in backend order with a placeholder only when there are none', async () => {
    const ordered = await fetchOne(productList({
      default_image: '/a.jpg',
      images: [{ image: '/b.jpg' }, { image: '/a.jpg' }],
      image: '/c.jpg'
    }))
    expect(ordered.images).toEqual(['/a.jpg', '/b.jpg', '/c.jpg'])

    // The default image may also arrive as an object; duplicates are dropped.
    const deduped = await fetchOne(productList({
      default_image: { image: '/x.jpg' },
      images: ['/x.jpg', '/y.jpg']
    }))
    expect(deduped.images).toEqual(['/x.jpg', '/y.jpg'])

    const placeholder = await fetchOne(productList({ name: 'No Image Product' }))
    expect(placeholder.images).toEqual(['/logo.png'])
  })

  it('sums variant stock and derives the availability flags', async () => {
    const inStock = await fetchOne(productList(), [
      variant({ current_stock: 3 }),
      variant({ id: 102, sku: 'SKU-2', current_stock: 2 })
    ])
    expect(inStock).toMatchObject({ stock: 5, outOfStock: false, upcoming: false })

    // Negative variant stock cannot drag the total below zero.
    const exhausted = await fetchOne(productList(), [variant({ current_stock: -4 })])
    expect(exhausted).toMatchObject({ stock: 0, outOfStock: true })

    // The backend flag marks availability even when a variant still has stock.
    const flagged = await fetchOne(productList({ is_out_of_stock: true }), [variant({ current_stock: 5 })])
    expect(flagged).toMatchObject({ stock: 5, outOfStock: true })

    const upcoming = await fetchOne(productList({ is_upcoming: true }), [variant({ current_stock: 5 })])
    expect(upcoming).toMatchObject({ upcoming: true, outOfStock: false })
  })

  it('derives colour/size choices from the variants and inherits the mapped price', async () => {
    const mapped = await fetchOne(productList({ effective_price: '70.00' }), [
      variant({ color: 'Red', size: 'L' }),
      variant({ id: 102, sku: 'SKU-2', color: 'Red', size: 'M' }),
      variant({ id: 103, sku: 'SKU-3', color: null, size: null })
    ])

    expect(mapped.colors).toEqual(['Red'])
    expect(mapped.sizes).toEqual(['L', 'M'])
    expect(mapped.variants).toHaveLength(3)
    // A variant without a colour renders as "Default" and is not a choice.
    expect(mapped.variants[2]).toMatchObject({ color: 'Default', size: null, price: 70, originalPrice: 100, sku: 'SKU-3' })

    const withoutChoices = await fetchOne(productList(), [])
    expect(withoutChoices.colors).toBeNull()
    expect(withoutChoices.sizes).toBeNull()
    expect(withoutChoices.variants).toEqual([])
  })

  it('falls back to slugified names and normalises brand and description', async () => {
    const explicit = await fetchOne(productList({
      name: 'Linen Shirt',
      slug: '  linen-shirt-2026  ',
      brand: { id: 3, name: 'Zayrah' },
      description: 'Full description',
      warranty: '1 Year'
    }))
    expect(explicit).toMatchObject({
      slug: 'linen-shirt-2026',
      brand: 'Zayrah',
      description: 'Full description',
      warranty: '1 Year'
    })

    const fallbacks = await fetchOne(productList({
      id: 2,
      name: 'Everyday Tee',
      brand: 'Borg',
      short_description: 'Short one'
    }))
    expect(fallbacks).toMatchObject({
      slug: 'everyday-tee',
      brand: 'Borg',
      description: 'Short one',
      warranty: ''
    })

    const anonymous = await fetchOne(productList({ id: 3, brand: null, name: '  Wide   Brim Hat ' }))
    expect(anonymous).toMatchObject({ slug: 'wide-brim-hat', brand: null, description: '' })
  })

  it('maps categories from the name and flags the first four products as featured', async () => {
    const store = useProductStore()
    vi.mocked(productsApi.list).mockResolvedValue(page([
      productList({ id: 1, name: 'A', category: 'Clothing' }),
      productList({ id: 2, name: 'B', category: 'Clothing' }),
      productList({ id: 3, name: 'C', category: 'Accessories' }),
      productList({ id: 4, name: 'D', category: 'Accessories' }),
      productList({ id: 5, name: 'E', category: '' })
    ]))

    await store.fetchProducts()

    expect(store.featuredProducts.map(product => product.id)).toEqual([1, 2, 3, 4])
    expect(store.categories).toEqual([
      { id: 'accessories', name: 'Accessories', icon: '👜', count: 2 },
      { id: 'clothing', name: 'Clothing', icon: '👕', count: 2 },
      { id: 'uncategorized', name: 'Uncategorized', icon: '📦', count: 1 }
    ])
    expect(store.products[4]).toMatchObject({ category: 'uncategorized', categoryName: 'Uncategorized' })
    expect(store.getProductsByCategory('clothing').map(product => product.id)).toEqual([1, 2])
  })

  it('fetchProductById maps a single product and reuses the cache', async () => {
    const store = useProductStore()
    vi.mocked(productsApi.getById).mockResolvedValue(detail({
      id: 9,
      effective_price: '70.00',
      default_image: { image: '/d.jpg' }
    }))
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([variant({ id: 101 })]))

    const first = await store.fetchProductById(9)
    expect(first).toMatchObject({ id: 9, name: 'Linen Shirt', price: 70, originalPrice: 100, images: ['/d.jpg'] })
    expect(first?.variants).toHaveLength(1)

    const second = await store.fetchProductById(9)
    expect(productsApi.getById).toHaveBeenCalledTimes(1)
    expect(second).toEqual(first)
  })

  it('surfaces fetch errors and keeps the store empty', async () => {
    const store = useProductStore()
    vi.mocked(productsApi.list).mockRejectedValue(apiError('Catalog down'))
    await store.fetchProducts()
    expect(store.error).toBe('Catalog down')
    expect(store.products).toEqual([])
    expect(store.loaded).toBe(false)

    vi.mocked(productsApi.list).mockRejectedValue({})
    await store.fetchProducts()
    expect(store.error).toBe('Failed to fetch products')
  })
})
