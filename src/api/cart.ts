import http from './http'
import type { CartItemResponse, CartItemsEnvelope } from './types'

function normalizeItems(envelope: CartItemsEnvelope): CartItemResponse[] {
  if (Array.isArray(envelope)) return envelope
  if (Array.isArray(envelope?.results)) return envelope.results
  if (Array.isArray(envelope?.items)) return envelope.items
  return []
}

export const cartApi = {
  async list(): Promise<CartItemResponse[]> {
    const response = await http.get<CartItemsEnvelope>('/api/v1/cart/items/')
    return normalizeItems(response)
  },

  async add(product: number, quantity: number): Promise<CartItemResponse> {
    return http.post<CartItemResponse>('/api/v1/cart/items/', { product, quantity })
  },

  async update(itemId: number, quantity: number): Promise<CartItemResponse> {
    return http.patch<CartItemResponse>(`/api/v1/cart/items/${itemId}/`, { quantity })
  },

  async remove(itemId: number): Promise<void> {
    await http.delete(`/api/v1/cart/items/${itemId}/`)
  }
}

export default cartApi
