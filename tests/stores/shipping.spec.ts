import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { shippingAdminApi } from '@/api/shipping'
import { useShippingStore } from '@/stores/admin/shippingStore'
import { apiError } from '../helpers'
import type {
  PaginatedResponse,
  ShippingMethod,
  ShippingRate,
  ShippingZone
} from '@/api/types'

vi.mock('@/api/shipping', () => ({
  shippingAdminApi: {
    zones: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    methods: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    rates: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() }
  }
}))

function zone(id: number, name: string, displayOrder = 0): ShippingZone {
  return {
    id,
    name,
    code: name.toUpperCase().replace(/\s+/g, '_'),
    is_default: false,
    is_active: true,
    display_order: displayOrder,
    created_at: '2026-01-01T00:00:00Z'
  }
}

function method(id: number, name: string, displayOrder = 0): ShippingMethod {
  return {
    id,
    name,
    code: name.toUpperCase().replace(/\s+/g, '_'),
    is_active: true,
    display_order: displayOrder,
    created_at: '2026-01-01T00:00:00Z'
  }
}

function rate(id: number, zoneName: string, methodName: string): ShippingRate {
  return {
    id,
    zone: 1,
    zone_name: zoneName,
    method: 1,
    method_name: methodName,
    base_charge: '60.00',
    free_shipping_threshold: null,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z'
  }
}

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

describe('admin shipping store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(shippingAdminApi.zones.list).mockResolvedValue(page([]))
    vi.mocked(shippingAdminApi.methods.list).mockResolvedValue(page([]))
    vi.mocked(shippingAdminApi.rates.list).mockResolvedValue(page([]))
  })

  it('loads all three collections, sorted by display order then name', async () => {
    vi.mocked(shippingAdminApi.zones.list).mockResolvedValue(
      page([zone(2, 'Outside Dhaka', 1), zone(1, 'Inside Dhaka', 0), zone(3, 'Courier', 1)])
    )
    vi.mocked(shippingAdminApi.rates.list).mockResolvedValue(
      page([rate(2, 'Outside Dhaka', 'Courier'), rate(1, 'Inside Dhaka', 'Courier')])
    )
    vi.mocked(shippingAdminApi.methods.list).mockResolvedValue(page([method(1, 'Courier', 0)]))

    const store = useShippingStore()
    await store.fetchAll()

    expect(store.zones.map(row => row.name)).toEqual(['Inside Dhaka', 'Courier', 'Outside Dhaka'])
    expect(store.methods.map(row => row.name)).toEqual(['Courier'])
    expect(store.rates.map(row => row.zone_name)).toEqual(['Inside Dhaka', 'Outside Dhaka'])
    expect(store.error).toBeNull()
    expect(shippingAdminApi.zones.list).toHaveBeenCalledWith({ page_size: 200 })
  })

  it('creates and updates zones through the same save action', async () => {
    const created = zone(1, 'Inside Dhaka')
    vi.mocked(shippingAdminApi.zones.create).mockResolvedValue(created)

    const store = useShippingStore()
    const createResult = await store.saveZone(null, {
      name: 'Inside Dhaka',
      code: 'DHAKA_IN',
      is_default: true,
      is_active: true,
      display_order: 0
    })

    expect(createResult.success).toBe(true)
    expect(shippingAdminApi.zones.create).toHaveBeenCalledWith({
      name: 'Inside Dhaka',
      code: 'DHAKA_IN',
      is_default: true,
      is_active: true,
      display_order: 0
    })
    expect(shippingAdminApi.zones.update).not.toHaveBeenCalled()

    vi.mocked(shippingAdminApi.zones.update).mockResolvedValue({ ...created, name: 'Renamed' })
    const updateResult = await store.saveZone(1, {
      name: 'Renamed',
      code: 'DHAKA_IN',
      is_default: true,
      is_active: true,
      display_order: 0
    })

    expect(updateResult.success).toBe(true)
    expect(shippingAdminApi.zones.update).toHaveBeenCalledWith(1, {
      name: 'Renamed',
      code: 'DHAKA_IN',
      is_default: true,
      is_active: true,
      display_order: 0
    })
  })

  it('surfaces the backend duplicate-rate message on save failure', async () => {
    vi.mocked(shippingAdminApi.rates.create).mockRejectedValue(
      apiError('An active rate for this zone and method already exists.')
    )

    const store = useShippingStore()
    const result = await store.saveRate(null, {
      zone: 1,
      method: 1,
      base_charge: 60,
      free_shipping_threshold: null,
      is_active: true
    })

    expect(result.success).toBe(false)
    expect(result.error).toBe('An active rate for this zone and method already exists.')
    expect(store.error).toBe('An active rate for this zone and method already exists.')
  })

  it('removes methods and reports delete failures', async () => {
    vi.mocked(shippingAdminApi.methods.remove).mockResolvedValue(undefined)

    const store = useShippingStore()
    expect((await store.removeMethod(5)).success).toBe(true)
    expect(shippingAdminApi.methods.remove).toHaveBeenCalledWith(5)

    vi.mocked(shippingAdminApi.rates.remove).mockRejectedValue(apiError('Cannot delete'))
    const failed = await store.removeRate(9)

    expect(failed.success).toBe(false)
    expect(failed.error).toBe('Cannot delete')
  })

  it('keeps the first fetch failure message from fetchAll', async () => {
    vi.mocked(shippingAdminApi.zones.list).mockRejectedValue(apiError('zones down'))
    vi.mocked(shippingAdminApi.methods.list).mockRejectedValue(apiError('methods down'))

    const store = useShippingStore()
    await store.fetchAll()

    expect(store.error).toBe('zones down')
    expect(store.zones).toEqual([])
    expect(store.methods).toEqual([])
    expect(store.rates).toEqual([])
  })
})
