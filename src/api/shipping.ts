import http from './http'
import type {
  AvailableShippingZone,
  ShippingOptionsResponse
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

export default shippingApi
