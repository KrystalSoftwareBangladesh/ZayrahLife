import { defineStore } from 'pinia'
import { ref } from 'vue'
import { shippingAdminApi } from '@/api/shipping'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ShippingMethod,
  ShippingMethodRequest,
  ShippingRate,
  ShippingRateRequest,
  ShippingZone,
  ShippingZoneRequest
} from '@/api/types'

export interface ShippingActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/**
 * How many rows one list fetch pulls. The shipping viewsets paginate
 * but expose no `search`/`ordering` filters (probe: `?ordering=` is
 * silently ignored), so the admin page searches and sorts the fetched
 * rows client-side and one page holds the whole delivery setup.
 */
const LIST_PAGE_SIZE = 200

function sortByName(rows: Array<{ display_order: number; name: string }>): void {
  rows.sort((a, b) => (a.display_order - b.display_order) || a.name.localeCompare(b.name))
}

function sortRates(rows: ShippingRate[]): void {
  rows.sort((a, b) => a.zone_name.localeCompare(b.zone_name) || a.method_name.localeCompare(b.method_name))
}

/**
 * Delivery setup for `/admin/shipping`: zones (delivery areas),
 * methods and the per zone+method charge rates. All three follow the
 * same list/save/remove shape; deletes are soft on the backend.
 */
export const useShippingStore = defineStore('shipping', () => {
  const zones = ref<ShippingZone[]>([])
  const methods = ref<ShippingMethod[]>([])
  const rates = ref<ShippingRate[]>([])

  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchZones(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await shippingAdminApi.zones.list({ page_size: LIST_PAGE_SIZE })
      const rows = response.results ?? []
      sortByName(rows)
      zones.value = rows
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the shipping zones')
      zones.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchMethods(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await shippingAdminApi.methods.list({ page_size: LIST_PAGE_SIZE })
      const rows = response.results ?? []
      sortByName(rows)
      methods.value = rows
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the shipping methods')
      methods.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchRates(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await shippingAdminApi.rates.list({ page_size: LIST_PAGE_SIZE })
      const rows = response.results ?? []
      sortRates(rows)
      rates.value = rows
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the shipping rates')
      rates.value = []
    } finally {
      loading.value = false
    }
  }

  /** Everything the shipping page shows. Keeps the first failure's message. */
  async function fetchAll(): Promise<void> {
    error.value = null
    await fetchZones()
    const firstError = error.value
    await fetchMethods()
    const methodError = error.value
    await fetchRates()
    error.value = firstError ?? methodError ?? error.value
  }

  async function saveZone(
    id: number | null,
    data: ShippingZoneRequest
  ): Promise<ShippingActionResult<ShippingZone>> {
    try {
      const zone = id === null
        ? await shippingAdminApi.zones.create(data)
        : await shippingAdminApi.zones.update(id, data)
      await fetchZones()
      return { success: true, result: zone }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the shipping zone')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function saveMethod(
    id: number | null,
    data: ShippingMethodRequest
  ): Promise<ShippingActionResult<ShippingMethod>> {
    try {
      const method = id === null
        ? await shippingAdminApi.methods.create(data)
        : await shippingAdminApi.methods.update(id, data)
      await fetchMethods()
      return { success: true, result: method }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the shipping method')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function saveRate(
    id: number | null,
    data: ShippingRateRequest
  ): Promise<ShippingActionResult<ShippingRate>> {
    try {
      const rate = id === null
        ? await shippingAdminApi.rates.create(data)
        : await shippingAdminApi.rates.update(id, data)
      await fetchRates()
      return { success: true, result: rate }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the shipping rate')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removeZone(id: number): Promise<ShippingActionResult<void>> {
    try {
      await shippingAdminApi.zones.remove(id)
      await fetchZones()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to remove the shipping zone')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removeMethod(id: number): Promise<ShippingActionResult<void>> {
    try {
      await shippingAdminApi.methods.remove(id)
      await fetchMethods()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to remove the shipping method')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removeRate(id: number): Promise<ShippingActionResult<void>> {
    try {
      await shippingAdminApi.rates.remove(id)
      await fetchRates()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to remove the shipping rate')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    zones,
    methods,
    rates,
    loading,
    error,
    fetchZones,
    fetchMethods,
    fetchRates,
    fetchAll,
    saveZone,
    saveMethod,
    saveRate,
    removeZone,
    removeMethod,
    removeRate
  }
})
