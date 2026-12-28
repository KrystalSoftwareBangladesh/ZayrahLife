import http from './http'
import type {
  InventoryMovement,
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
 * Inventory movements (`/api/v1/inventory-movements/`). The admin
 * surface here is read-only: the list is the audit trail of stock in/out
 * (purchase, sale, refund, adjustment, opening balance), and the
 * create route is left to the owning flows (POS, purchases).
 */
export const inventoryApi = {
  /** Newest first by default (`-created_at`). */
  async listMovements(params: InventoryMovementListParams = {}): Promise<PaginatedResponse<InventoryMovement>> {
    return http.get<PaginatedResponse<InventoryMovement>>(`/api/v1/inventory-movements/${buildQuery(params)}`)
  }
}

export default inventoryApi
