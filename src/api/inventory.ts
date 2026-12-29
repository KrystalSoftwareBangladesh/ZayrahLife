import http from './http'
import type {
  InventoryMovement,
  InventoryMovementCreateRequest,
  InventoryMovementListParams,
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
 * Inventory movements (`/api/v1/inventory-movements/`).
 *
 * The list is the audit trail of stock in/out (purchase, sale, refund,
 * adjustment, opening balance). The docs first described it as
 * read-only, but the read-only probe for issue #133 found the write
 * surface: `InventoryMovementViewSet` routes `CreateModelMixin`, so
 * `POST` records a movement (permission `add_inventorymovement`) and,
 * because a variant's stock is the sum of its active movements, an
 * `ADJUSTMENT`/`MANUAL` movement IS a stock adjustment. The owning
 * flows (purchases, sales) still create their own movements.
 */
export const inventoryApi = {
  /** Newest first by default (`-created_at`). */
  async listMovements(params: InventoryMovementListParams = {}): Promise<PaginatedResponse<InventoryMovement>> {
    return http.get<PaginatedResponse<InventoryMovement>>(`/api/v1/inventory-movements/${buildQuery(params)}`)
  },

  /**
   * Records one movement; `created_by` is stamped server-side. Used by
   * the admin stock adjustment (`movement_type: 'ADJUSTMENT'`,
   * `reference_type: 'MANUAL'`, signed `quantity`).
   */
  async createMovement(data: InventoryMovementCreateRequest): Promise<InventoryMovement> {
    return http.post<InventoryMovement>('/api/v1/inventory-movements/', data)
  }
}

export default inventoryApi
