import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { productsApi, productVariantsApi } from '@/api/products'
import { categoriesApi } from '@/api/categories'
import type {
  CategoryTreeNode,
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
    attributeFacets: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  },
  productVariantsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  },
  brandsApi: {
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

/**
 * The live schema types `current_selling_price` as required-but-nullable: an
 * upcoming product's price is serialized `null` to storefront consumers (the
 * backend hides it — see the issue #175 probe notes), while the local
 * `ProductList`/`ProductDetail` types still narrow it to `string`. Payloads
 * modelling that null therefore need one cast at the fixture boundary.
 */
type NullablePrice<T> = Omit<T, 'current_selling_price'> & { current_selling_price: string | null }

function productList(overrides: Partial<NullablePrice<ProductList>> & { categories?: Array<{ id: number; name: string; slug: string }> } = {}): ProductList {
  return {
    id: 1,
    name: 'Linen Shirt',
    category: 'Clothing',
    current_selling_price: '100.00',
    ...overrides
  } as ProductList
}

function detail(overrides: Partial<NullablePrice<ProductDetail>> = {}): ProductDetail {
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
  } as ProductDetail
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

/** Catalog rows: one list call, no variants (the list carries none). */
async function fetchOne(product: ProductList) {
  const store = useProductStore()
  vi.mocked(productsApi.list).mockResolvedValue(page([product]))
  vi.mocked(productsApi.attributeFacets).mockResolvedValue([])
  await store.fetchProducts(true)
  return store.products[0]
}

/** Fully loaded product (detail payload + its variants) via the product page. */
async function fetchDetail(row: ProductDetail, variants: ProductVariantList[] = []) {
  const store = useProductStore()
  vi.mocked(productsApi.getById).mockResolvedValue(row)
  vi.mocked(productVariantsApi.list).mockResolvedValue(page(variants))
  return store.fetchProductById(row.id)
}

describe('product mapping', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([]))
    vi.mocked(productsApi.attributeFacets).mockResolvedValue([])
    vi.mocked(categoriesApi.roots).mockResolvedValue([])
    vi.mocked(categoriesApi.children).mockResolvedValue([])
    vi.mocked(categoriesApi.priceRange).mockResolvedValue({ category_id: 1, min_price: 0, max_price: 100 })
  })

  it('keeps the regular price when no discount applies', async () => {
    const plain = await fetchOne(productList({ current_selling_price: '50.00' }))
    expect(plain).toMatchObject({ price: 50, originalPrice: null, isOnSale: false, discountPercent: null })

    // An explicit is_on_sale=false wins even over a lower effective price.
    const forced = await fetchOne(productList({ current_selling_price: '50.00', effective_price: '30.00', is_on_sale: false }))
    expect(forced).toMatchObject({ price: 50, originalPrice: null, isOnSale: false })
  })

  it('maps price/originalPrice discount semantics', async () => {
    const discounted = await fetchOne(productList({
      current_selling_price: '100.00',
      effective_price: '80.00',
      is_on_sale: true,
      discount_percent: 20,
      discount_ends_at: '2026-12-31T00:00:00Z'
    }))
    expect(discounted).toMatchObject({
      price: 80,
      originalPrice: 100,
      isOnSale: true,
      discountPercent: 20,
      discountEndsAt: '2026-12-31T00:00:00Z'
    })

    // Without an explicit percent it is derived from the two prices.
    const derived = await fetchOne(productList({ current_selling_price: '100.00', effective_price: '75.00', is_on_sale: true }))
    expect(derived).toMatchObject({ price: 75, originalPrice: 100, discountPercent: 25 })

    // Explicit is_on_sale=true outranks the numeric comparison.
    const forced = await fetchOne(productList({ current_selling_price: '100.00', effective_price: '100.00', is_on_sale: true }))
    expect(forced).toMatchObject({ price: 100, originalPrice: 100, isOnSale: true })
  })

  it('resolves images in backend order with a placeholder only when there are none', async () => {
    const ordered = await fetchOne(productList({
      default_image: { image: '/a.jpg' },
      images: [{ image: '/b.jpg' }, '/c.jpg', { image: '/a.jpg' }],
      image: '/d.jpg'
    }))
    expect(ordered.images).toEqual(['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg'])

    const plain = await fetchOne(productList({ images: ['/x.jpg', '/y.jpg'] }))
    expect(plain.images).toEqual(['/x.jpg', '/y.jpg'])

    const anonymous = await fetchOne(productList({ images: [] }))
    expect(anonymous.images).toEqual(['/logo.png'])
  })

  it('derives list availability from the backend flags and keeps rows addable', async () => {
    // List rows carry no variants: stock falls back to the "unknown" sentinel
    // so cards stay addable instead of rendering as sold out.
    const healthy = await fetchOne(productList())
    expect(healthy.stock).toBeGreaterThan(0)
    expect(healthy).toMatchObject({ outOfStock: false, upcoming: false, variants: [], colors: null, sizes: null })

    const flaggedOut = await fetchOne(productList({ is_out_of_stock: true }))
    expect(flaggedOut).toMatchObject({ outOfStock: true, upcoming: false })

    const upcoming = await fetchOne(productList({ is_upcoming: true }))
    expect(upcoming).toMatchObject({ upcoming: true })
  })

  it('hides the price of upcoming products (the backend serialises it null)', async () => {
    // Storefront consumers never receive an upcoming product's price:
    // `current_selling_price`/`effective_price` arrive as null and the view
    // model must never fabricate one (issue #175).
    const hidden = await fetchOne(productList({ is_upcoming: true, current_selling_price: null }))
    expect(hidden).toMatchObject({
      upcoming: true,
      priceHidden: true,
      price: 0,
      originalPrice: null,
      isOnSale: false,
      discountPercent: null,
      discountEndsAt: null
    })

    // Even a payload that still carries prices (staff) must not leak one,
    // and no discount metadata may survive the hiding either.
    const staffRow = await fetchOne(productList({
      is_upcoming: true,
      current_selling_price: '100.00',
      effective_price: '80.00',
      is_on_sale: true,
      discount_percent: 20,
      discount_ends_at: '2026-12-31T00:00:00Z'
    }))
    expect(staffRow).toMatchObject({
      priceHidden: true,
      price: 0,
      originalPrice: null,
      isOnSale: false,
      discountPercent: null,
      discountEndsAt: null
    })
  })

  it('keeps prices visible for regular and out-of-stock products', async () => {
    const plain = await fetchOne(productList())
    expect(plain).toMatchObject({ priceHidden: false, price: 100, upcoming: false })

    // Out-of-stock products stay priced — only upcoming hides the price.
    const soldOut = await fetchOne(productList({ is_out_of_stock: true }))
    expect(soldOut).toMatchObject({ priceHidden: false, price: 100, outOfStock: true })
  })

  it('hides variant prices on upcoming details', async () => {
    const mapped = await fetchDetail(
      detail({ is_upcoming: true, current_selling_price: null }),
      [variant({ id: 1, current_stock: 3 })]
    )
    expect(mapped).toMatchObject({ upcoming: true, priceHidden: true, price: 0, originalPrice: null })
    expect(mapped?.variants[0]).toMatchObject({ price: 0, originalPrice: null })
  })

  it('maps detail variants: stock sum, colour/size choices and inherited prices', async () => {
    const mapped = await fetchDetail(
      detail({ current_selling_price: '100.00', effective_price: '80.00', is_on_sale: true }),
      [
        variant({ id: 1, color: 'Red', size: 'L', current_stock: 3 }),
        variant({ id: 2, color: 'Blue', size: null, current_stock: 2 }),
        variant({ id: 3, color: 'Red', size: 'L', current_stock: 1 })
      ]
    )

    expect(mapped).toMatchObject({ price: 80, originalPrice: 100, stock: 6, outOfStock: false })
    expect(mapped?.colors).toEqual(['Red', 'Blue'])
    expect(mapped?.sizes).toEqual(['L'])
    // Variants inherit the mapped price pair so the picker shows the discount.
    expect(mapped?.variants[0]).toMatchObject({ price: 80, originalPrice: 100 })
    expect(mapped?.variants[1]).toMatchObject({ size: null, stock: 2 })
  })

  it('flags a detail out of stock when its variants have no stock', async () => {
    const mapped = await fetchDetail(detail(), [variant({ current_stock: 0 })])
    expect(mapped).toMatchObject({ stock: 0, outOfStock: true })
  })

  it('falls back to slugified names and normalises brand and description', async () => {
    const anonymous = await fetchOne(productList({ name: '  Wide Brim Hat! ', brand: null, description: '' }))
    expect(anonymous).toMatchObject({ slug: 'wide-brim-hat', brand: null, description: '' })

    const branded = await fetchOne(productList({ name: 'Hat', brand: { id: 3, name: 'Zayrah' }, short_description: 'Short' }))
    expect(branded).toMatchObject({ brand: 'Zayrah', description: 'Short' })
  })

  it('prefers the embedded category ref over the name string and flags the first four products as featured', async () => {
    const store = useProductStore()
    vi.mocked(productsApi.list).mockResolvedValue(page([
      productList({ id: 1, name: 'A', category: 'Clothing' }),
      productList({ id: 2, name: 'B', categories: [{ id: 7, name: 'Accessories', slug: 'accessories' }] }),
      productList({ id: 3, name: 'C', category: 'Accessories' }),
      productList({ id: 4, name: 'D', category: '' }),
      productList({ id: 5, name: 'E', category: 'Clothing' })
    ]))
    vi.mocked(productsApi.attributeFacets).mockResolvedValue([])

    await store.fetchProducts(true)

    // featured = the first four rows of the fetched catalog page
    expect(store.products.map(product => product.featured)).toEqual([true, true, true, true, false])
    // The embedded ref wins the display name as well as the slug and id; the
    // legacy name string is only the fallback for rows without a ref.
    expect(store.products[0]).toMatchObject({ category: 'clothing', categoryName: 'Clothing', categoryId: null })
    expect(store.products[1]).toMatchObject({ category: 'accessories', categoryName: 'Accessories', categoryId: 7 })
    expect(store.products[3]).toMatchObject({ category: 'uncategorized', categoryName: 'Uncategorized' })

    // Without a legacy name string the ref still supplies the display name.
    vi.mocked(productsApi.list).mockResolvedValue(page([
      productList({ id: 9, name: 'Z', category: '', categories: [{ id: 7, name: 'Accessories', slug: 'accessories' }] })
    ]))
    await store.fetchProducts(true)
    expect(store.products[0]).toMatchObject({ category: 'accessories', categoryName: 'Accessories', categoryId: 7 })
  })

  it('fetchCategoryTree fills the home tiles from the root categories', async () => {
    const store = useProductStore()
    const roots = [
      { id: 1, name: 'Clothing', slug: 'clothing' },
      { id: 2, name: 'Accessories', slug: 'accessories' }
    ] as unknown as CategoryTreeNode[]
    vi.mocked(categoriesApi.roots).mockResolvedValue(roots)

    await store.fetchCategoryTree()

    expect(store.categoryRoots).toEqual(roots)
    expect(store.categories.map(category => category.slug)).toEqual(['clothing', 'accessories'])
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
    vi.mocked(productsApi.attributeFacets).mockResolvedValue([])

    await store.fetchProducts(true)

    expect(store.error).toBe('Catalog down')
    expect(store.products).toEqual([])
  })
})
