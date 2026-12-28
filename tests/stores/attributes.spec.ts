import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { attributesApi, attributeValuesApi } from '@/api/attributes'
import { useAdminAttributeStore } from '@/stores/admin/attributeStore'
import { apiError, flushAll } from '../helpers'
import type { Attribute, AttributeValue, PaginatedResponse } from '@/api/types'

vi.mock('@/api/attributes', () => ({
  attributesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  },
  attributeValuesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  }
}))

function attribute(id: number, name: string, valuesCount = 0): Attribute {
  return {
    id,
    name,
    slug: name.toLowerCase(),
    group: 'Memory',
    unit: '',
    is_filterable: true,
    display_order: 1,
    values_count: valuesCount
  }
}

function value(id: number, valueName: string, productCount = 0): AttributeValue {
  return {
    id,
    attribute: 1,
    value: valueName,
    slug: valueName.toLowerCase(),
    numeric_value: null,
    display_order: 1,
    product_count: productCount
  }
}

function page<T>(results: T[], count = results.length, hasNext = false): PaginatedResponse<T> {
  return { count, next: hasNext ? 'next' : null, previous: null, results }
}

describe('admin attribute store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads attributes with the list pagination mapped', async () => {
    vi.mocked(attributesApi.list).mockResolvedValue(page([attribute(1, 'RAM Type', 2)], 25, true))

    const store = useAdminAttributeStore()
    await store.fetchAttributes({ search: 'ram', page: 2 })

    expect(attributesApi.list).toHaveBeenCalledWith(expect.objectContaining({ search: 'ram', page: 2 }))
    expect(store.attributes).toHaveLength(1)
    expect(store.pagination.count).toBe(25)
    expect(store.pagination.page).toBe(2)
    expect(store.pagination.hasNext).toBe(true)
  })

  it('surfaces the API refusal when deleting an attribute in use', async () => {
    vi.mocked(attributesApi.list).mockResolvedValue(page([attribute(1, 'RAM Type', 2)]))
    vi.mocked(attributesApi.remove).mockRejectedValue(
      apiError('Request failed', {
        success: false,
        message: 'This attribute is used by 2 active product value(s). Remove it from those products first.'
      }, 400)
    )

    const store = useAdminAttributeStore()
    await store.fetchAttributes()
    const result = await store.deleteAttribute(1)

    expect(result.success).toBe(false)
    expect(result.error).toContain('used by 2 active product value(s)')
    expect(store.error).toContain('used by 2 active product value(s)')
  })

  it('refuses nothing on the happy path and refreshes the list', async () => {
    vi.mocked(attributesApi.list).mockResolvedValue(page([attribute(1, 'RAM Type')]))
    vi.mocked(attributesApi.create).mockResolvedValue(attribute(2, 'Capacity'))

    const store = useAdminAttributeStore()
    await store.fetchAttributes()
    const result = await store.createAttribute({ name: 'Capacity' })

    expect(result.success).toBe(true)
    expect(result.attribute?.slug).toBe('capacity')
    expect(attributesApi.list).toHaveBeenCalledTimes(2)
  })

  it('loads values for the selected attribute only', async () => {
    vi.mocked(attributeValuesApi.list).mockResolvedValue(page([value(10, 'DDR5', 3)]))

    const store = useAdminAttributeStore()
    store.selectAttribute(attribute(1, 'RAM Type', 1))
    await flushAll()

    expect(attributeValuesApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ attribute: 1, page: 1 })
    )
    expect(store.values).toHaveLength(1)
    expect(store.valuesPagination.count).toBe(1)

    store.clearSelection()
    await flushAll()
    expect(store.selectedAttributeId).toBeNull()
    expect(store.values).toHaveLength(0)
  })

  it('keeps the get-or-create value payload minimal', async () => {
    vi.mocked(attributeValuesApi.list).mockResolvedValue(page([]))
    vi.mocked(attributeValuesApi.create).mockResolvedValue(value(11, 'DDR5'))

    const store = useAdminAttributeStore()
    store.selectAttribute(attribute(1, 'RAM Type'))
    await flushAll()

    const result = await store.createValue({ attribute: 1, value: 'DDR5' })

    expect(result.success).toBe(true)
    expect(attributeValuesApi.create).toHaveBeenCalledWith({ attribute: 1, value: 'DDR5' })
  })

  it('surfaces the API refusal when deleting a value in use', async () => {
    vi.mocked(attributeValuesApi.list).mockResolvedValue(page([value(10, 'DDR5', 2)]))
    vi.mocked(attributeValuesApi.remove).mockRejectedValue(
      apiError('Request failed', {
        success: false,
        message: 'This value is used by 2 active product(s). Remove it from those products first.'
      }, 400)
    )

    const store = useAdminAttributeStore()
    store.selectAttribute(attribute(1, 'RAM Type'))
    await flushAll()

    const result = await store.deleteValue(10)

    expect(result.success).toBe(false)
    expect(result.error).toContain('used by 2 active product(s)')
  })
})
