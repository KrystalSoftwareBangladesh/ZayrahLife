import http from './http'
import type {
  PaginatedResponse,
  WishlistAddRequest,
  WishlistItem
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
 * The signed-in customer's wishlist (`/api/v1/wishlists/`). Auth-gated:
 * anonymous calls answer `401`. Rows carry the wishlist line id plus an
 * embedded `ProductList`, and removal is by row id (soft delete on the
 * backend).
 */
export const wishlistApi = {
  /** The caller's active wishlist rows, newest first. */
  async list(params: { page?: number; page_size?: number } = {}): Promise<PaginatedResponse<WishlistItem>> {
    return http.get<PaginatedResponse<WishlistItem>>(`/api/v1/wishlists/${buildQuery(params)}`)
  },

  /** Adds a product (201 → the row). Re-adding returns the existing row. */
  async add(productId: number): Promise<WishlistItem> {
    const data: WishlistAddRequest = { product: productId }
    return http.post<WishlistItem>('/api/v1/wishlists/', data)
  },

  /** Removes one wishlist row (204). */
  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/wishlists/${id}/`)
  }
}

export default wishlistApi
