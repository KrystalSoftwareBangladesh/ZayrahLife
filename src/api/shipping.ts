import http from './http'
import type {
  AvailableShippingZone,
  PaginatedResponse,
  ShippingMethod,
  ShippingMethodRequest,
  ShippingOptionsResponse,
  ShippingListParams,
  ShippingRate,
  ShippingRateRequest,
  ShippingZone,
  ShippingZoneRequest
} from './types'

export type AvailableShippingZonesResponse = AvailableShippingZone[] | { results?: AvailableShippingZone[] }

function normalizeList(response: AvailableShippingZonesResponse): AvailableShippingZone[] {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.results)) return response.results
  return []
}

export const shippingApi = {
  /** Delivery methods (and their charges) for a saved address's delivery area. */
  async getOptions(addressId: number): Promise<ShippingOptionsResponse> {
    return http.get<ShippingOptionsResponse>(`/api/v1/shipping/options/?address_id=${addressId}`)
  },

  /** The delivery areas a new address can pick from. */
  async getAvailableZones(): Promise<AvailableShippingZone[]> {
    const response = await http.get<AvailableShippingZonesResponse>('/api/v1/shipping/zones/available/')
    return normalizeList(response)
  }
}

function buildQuery(params: ShippingListParams): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/**
 * Admin CRUD for the delivery setup behind `shippingApi.getOptions`:
 * zones (delivery areas), methods and the per zone+method rates.
 *
 * The viewsets paginate (`page`, `page_size`) but expose no
 * `search`/`ordering` filters (probe: `?ordering=` is silently
 * ignored), so the admin store searches and sorts client-side.
 */
export const shippingAdminApi = {
  zones: {
    async list(params: ShippingListParams = {}): Promise<PaginatedResponse<ShippingZone>> {
      return http.get<PaginatedResponse<ShippingZone>>(`/api/v1/shipping/zones/${buildQuery(params)}`)
    },

    async getById(id: number): Promise<ShippingZone> {
      return http.get<ShippingZone>(`/api/v1/shipping/zones/${id}/`)
    },

    async create(data: ShippingZoneRequest): Promise<ShippingZone> {
      return http.post<ShippingZone>('/api/v1/shipping/zones/', data)
    },

    /** Partial update; code uniqueness is validated server-side. */
    async update(id: number, data: Partial<ShippingZoneRequest>): Promise<ShippingZone> {
      return http.patch<ShippingZone>(`/api/v1/shipping/zones/${id}/`, data)
    },

    /** Soft delete. */
    async remove(id: number): Promise<void> {
      await http.delete<void>(`/api/v1/shipping/zones/${id}/`)
    }
  },

  methods: {
    async list(params: ShippingListParams = {}): Promise<PaginatedResponse<ShippingMethod>> {
      return http.get<PaginatedResponse<ShippingMethod>>(`/api/v1/shipping/methods/${buildQuery(params)}`)
    },

    async getById(id: number): Promise<ShippingMethod> {
      return http.get<ShippingMethod>(`/api/v1/shipping/methods/${id}/`)
    },

    async create(data: ShippingMethodRequest): Promise<ShippingMethod> {
      return http.post<ShippingMethod>('/api/v1/shipping/methods/', data)
    },

    /** Partial update; code uniqueness is validated server-side. */
    async update(id: number, data: Partial<ShippingMethodRequest>): Promise<ShippingMethod> {
      return http.patch<ShippingMethod>(`/api/v1/shipping/methods/${id}/`, data)
    },

    /** Soft delete. */
    async remove(id: number): Promise<void> {
      await http.delete<void>(`/api/v1/shipping/methods/${id}/`)
    }
  },

  rates: {
    async list(params: ShippingListParams = {}): Promise<PaginatedResponse<ShippingRate>> {
      return http.get<PaginatedResponse<ShippingRate>>(`/api/v1/shipping/rates/${buildQuery(params)}`)
    },

    async getById(id: number): Promise<ShippingRate> {
      return http.get<ShippingRate>(`/api/v1/shipping/rates/${id}/`)
    },

    async create(data: ShippingRateRequest): Promise<ShippingRate> {
      return http.post<ShippingRate>('/api/v1/shipping/rates/', data)
    },

    /**
     * Partial update. Creating or re-activating a second active rate for
     * the same zone+method answers `400` with the backend's message.
     */
    async update(id: number, data: Partial<ShippingRateRequest>): Promise<ShippingRate> {
      return http.patch<ShippingRate>(`/api/v1/shipping/rates/${id}/`, data)
    },

    /** Soft delete. */
    async remove(id: number): Promise<void> {
      await http.delete<void>(`/api/v1/shipping/rates/${id}/`)
    }
  }
}

export default shippingApi
