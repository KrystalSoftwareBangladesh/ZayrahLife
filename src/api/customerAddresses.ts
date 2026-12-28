import http from './http'
import type {
  CustomerAddress,
  CustomerAddressCreateRequest,
  CustomerAddressUpdateRequest
} from './types'

export type CustomerAddressListResponse =
  | CustomerAddress[]
  | { results?: CustomerAddress[] }

function normalizeList(response: CustomerAddressListResponse): CustomerAddress[] {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.results)) return response.results
  return []
}

export const customerAddressesApi = {
  async list(): Promise<CustomerAddress[]> {
    const response = await http.get<CustomerAddressListResponse>('/api/v1/customer-addresses/')
    return normalizeList(response)
  },

  async create(data: CustomerAddressCreateRequest): Promise<CustomerAddress> {
    return http.post<CustomerAddress>('/api/v1/customer-addresses/', data)
  },

  async update(id: number, data: CustomerAddressUpdateRequest): Promise<CustomerAddress> {
    return http.patch<CustomerAddress>(`/api/v1/customer-addresses/${id}/`, data)
  }
}

export default customerAddressesApi
