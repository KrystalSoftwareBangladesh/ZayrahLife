import { defineStore } from 'pinia'
import { ref } from 'vue'
import { inventoryApi } from '@/api/inventory'
import { productVariantsApi } from '@/api/products'
import { formatApiError } from '@/utils/apiErrors'
import type { InventoryMovement, ProductVariantList } from '@/api/types'

export interface VariantOption {
  value: number
  label: string
  sku: string
  stock: number
}

export type AdjustResult =
  | { success: true; movement: InventoryMovement }
  | { success: false; error: string }

/**
 * Manual stock adjustments (issue #133).
 *
 * The read-only probe found the write surface: `POST
 * /api/v1/inventory-movements/` (`InventoryMovementViewSet` routes
 * `CreateModelMixin`) records a movement, and since a variant's stock
 * is the sum of its active movements an `ADJUSTMENT`/`MANUAL` row IS
 * the adjustment. Nothing here is invented: the action posts exactly
 * the documented movement shape and `created_by` is stamped by the
 * server.
 */
export const useInventoryAdjustmentStore = defineStore('adminInventoryAdjustments', () => {
  const variantOptions = ref<VariantOption[]>([])
  const variantsLoading = ref(false)
  const submitting = ref(false)
  const error = ref<string | null>(null)

  /** Variant picker options (SKU, attributes and live stock per row). */
  async function fetchVariantOptions(search?: string): Promise<void> {
    variantsLoading.value = true
    try {
      const result: VariantOption[] = []
      let page = 1
      let hasNext = true
      while (hasNext && page <= 10) {
        const response = await productVariantsApi.list({
          page,
          page_size: 100,
          ...(search ? { search } : {})
        })
        result.push(
          ...response.results.map((variant: ProductVariantList) => ({
            value: variant.id,
            label: `${variant.product} — ${variant.sku} (${variant.color || '-'}/${variant.size || '-'}) · ${variant.current_stock} in stock`,
            sku: variant.sku,
            stock: variant.current_stock
          }))
        )
        hasNext = !!response.next
        page += 1
      }
      variantOptions.value = result
    } catch {
      variantOptions.value = []
    } finally {
      variantsLoading.value = false
    }
  }

  /**
   * Posts one `ADJUSTMENT` movement. `quantity` is the signed delta:
   * positive adds stock, negative removes it.
   */
  async function adjustStock(input: {
    variantId: number
    quantity: number
    referenceId?: number | null
  }): Promise<AdjustResult> {
    error.value = null

    if (!input.variantId) {
      const message = 'Choose a product variant to adjust.'
      error.value = message
      return { success: false, error: message }
    }
    if (!Number.isInteger(input.quantity) || input.quantity === 0) {
      const message = 'The adjustment quantity must be a non-zero whole number.'
      error.value = message
      return { success: false, error: message }
    }

    submitting.value = true
    try {
      const movement = await inventoryApi.createMovement({
        product_variant_id: input.variantId,
        quantity: input.quantity,
        movement_type: 'ADJUSTMENT',
        reference_type: 'MANUAL',
        reference_id: input.referenceId && Number.isInteger(input.referenceId) ? input.referenceId : null
      })
      return { success: true, movement }
    } catch (err) {
      const message = formatApiError(err, 'Failed to post the stock adjustment')
      error.value = message
      return { success: false, error: message }
    } finally {
      submitting.value = false
    }
  }

  function clearError(): void {
    error.value = null
  }

  return {
    variantOptions,
    variantsLoading,
    submitting,
    error,
    fetchVariantOptions,
    adjustStock,
    clearError
  }
})
