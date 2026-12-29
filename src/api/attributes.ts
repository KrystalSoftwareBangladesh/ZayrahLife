import http from './http'
import type {
  Attribute,
  AttributeCreateRequest,
  AttributeListParams,
  AttributeUpdateRequest,
  AttributeValue,
  AttributeValueCreateRequest,
  AttributeValueListParams,
  AttributeValueUpdateRequest,
  PaginatedResponse
} from './types'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/**
 * Admin CRUD for product attributes and their values
 * (`/api/v1/attributes/`, `/api/v1/attribute-values/`). The managed
 * `is_filterable` attributes are exactly what the public
 * `GET /api/v1/products/attribute-facets/` surface offers as storefront
 * catalog facets.
 */
export const attributesApi = {
  /** Attribute rows with `values_count`; filter by `search`/`is_filterable`/`group`. */
  async list(params: AttributeListParams = {}): Promise<PaginatedResponse<Attribute>> {
    return http.get<PaginatedResponse<Attribute>>(`/api/v1/attributes/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<Attribute> {
    return http.get<Attribute>(`/api/v1/attributes/${id}/`)
  },

  /** The slug is generated from the name server-side. */
  async create(data: AttributeCreateRequest): Promise<Attribute> {
    return http.post<Attribute>('/api/v1/attributes/', data)
  },

  async update(id: number, data: AttributeUpdateRequest): Promise<Attribute> {
    return http.patch<Attribute>(`/api/v1/attributes/${id}/`, data)
  },

  /**
   * Soft delete (204). Refused while an active product uses one of its
   * values — the API answers 400 with the in-use message, which callers
   * surface through `formatApiError`.
   */
  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/attributes/${id}/`)
  }
}

export const attributeValuesApi = {
  /** Value rows with `product_count`; filter by `search`/`attribute`. */
  async list(params: AttributeValueListParams = {}): Promise<PaginatedResponse<AttributeValue>> {
    return http.get<PaginatedResponse<AttributeValue>>(`/api/v1/attribute-values/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<AttributeValue> {
    return http.get<AttributeValue>(`/api/v1/attribute-values/${id}/`)
  },

  /** Get-or-create: 201 when created, 200 with the existing value otherwise. */
  async create(data: AttributeValueCreateRequest): Promise<AttributeValue> {
    return http.post<AttributeValue>('/api/v1/attribute-values/', data)
  },

  async update(id: number, data: AttributeValueUpdateRequest): Promise<AttributeValue> {
    return http.patch<AttributeValue>(`/api/v1/attribute-values/${id}/`, data)
  },

  /** Soft delete (204); refused while an active product uses the value. */
  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/attribute-values/${id}/`)
  }
}

export default attributesApi
