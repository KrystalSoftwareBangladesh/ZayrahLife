import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { productsApi, productVariantsApi } from '@/api/products'
import { categoriesApi } from '@/api/categories'
import type { PaginatedResponse, ProductDetail, ProductList } from '@/api/types'
import { useProductStore } from '@/stores/products'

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

function productList(overrides: Partial<ProductList> = {}): ProductList {
  return {
    id: 1,
    name: 'Linen Shirt',
    category: 'Clothing',
    current_selling_price: '100.00',
    ...overrides
  }
}

async function fetchOne(product: ProductList) {
  const store = useProductStore()
  vi.mocked(productsApi.list).mockResolvedValue(page([product]))
  vi.mocked(productsApi.attributeFacets).mockResolvedValue([])
  await store.fetchProducts(true)
  return store.products[0]
}

/** Issue #151: rendition URLs feed the card srcset. */
describe('product image sources (issue #151)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(productVariantsApi.list).mockResolvedValue(page([]))
    vi.mocked(categoriesApi.roots).mockResolvedValue([])
    vi.mocked(categoriesApi.children).mockResolvedValue([])
  })

  it('maps default_image renditions alongside the plain image order', async () => {
    const mapped = await fetchOne(
      productList({
        default_image: {
          image: '/media/a.jpg',
          image_small: '/media/a-small.jpg',
          image_medium: '/media/a-medium.jpg',
          width: 1200,
          height: 800,
          alt_text: 'Front'
        },
        images: [{ image: '/media/b.jpg', image_small: '/media/b-small.jpg' }, '/media/c.jpg']
      } as Partial<ProductList>)
    )

    expect(mapped?.images).toEqual(['/media/a.jpg', '/media/b.jpg', '/media/c.jpg'])
    expect(mapped?.imageSources).toEqual([
      {
        url: '/media/a.jpg',
        small: '/media/a-small.jpg',
        medium: '/media/a-medium.jpg',
        width: 1200,
        height: 800,
        alt: 'Front'
      },
      {
        url: '/media/b.jpg',
        small: '/media/b-small.jpg',
        medium: null,
        width: null,
        height: null,
        alt: null
      },
      { url: '/media/c.jpg', small: null, medium: null, width: null, height: null, alt: null }
    ])
  })

  it('falls back to the placeholder source when there is no image at all', async () => {
    const mapped = await fetchOne(productList({ images: [] }))
    expect(mapped?.images).toEqual(['/logo.png'])
    expect(mapped?.imageSources).toEqual([
      { url: '/logo.png', small: null, medium: null, width: null, height: null, alt: null }
    ])
  })

  it('maps detail payloads the same way', async () => {
    const store = useProductStore()
    vi.mocked(productsApi.getById).mockResolvedValue({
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
      images: [{ image: '/media/x.jpg', image_medium: '/media/x-medium.jpg', alt_text: 'Side' }]
    } as unknown as ProductDetail)

    const mapped = await store.fetchProductById(9)
    expect(mapped?.imageSources).toEqual([
      {
        url: '/media/x.jpg',
        small: null,
        medium: '/media/x-medium.jpg',
        width: null,
        height: null,
        alt: 'Side'
      }
    ])
  })
})
