import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { productsApi, productVariantsApi } from '@/api/products'
import { isApiError, isRecord } from '@/utils/apiErrors'
import type {
  ApiError,
  CatalogProductListParams,
  ProductBulkBrandUpdateResult,
  ProductBulkDiscountRemoveResult,
  ProductBulkDiscountResult,
  ProductBulkWarrantyUpdateResult,
  ProductCreateRequest,
  ProductDetail,
  ProductDiscountRequest,
  ProductList,
  ProductPriceHistoryEntry,
  ProductUpdateRequest,
  ProductVariantCreateRequest,
  ProductVariantList,
  ProductVariantUpdateRequest
} from '@/api/types'

// ── Products bulk operations and price history (issue #149) ───
// BEGIN issue#149 cluster

/** Largest batch the bulk product endpoints accept per request. */
export const PRODUCT_BULK_BATCH_SIZE = 100

/** Store list params: the catalog filters plus the legacy single `category`. */
export type AdminProductListParams = CatalogProductListParams & { category?: number }

export type ProductBulkActionKind = 'brand' | 'warranty' | 'set-discount' | 'remove-discount'

/** The four bulk mutations the products page offers. */
export type ProductBulkAction =
  | { kind: 'brand'; brand: number | null }
  | { kind: 'warranty'; warranty: string }
  | { kind: 'set-discount'; discount: ProductDiscountRequest }
  | { kind: 'remove-discount' }

export interface ProductBulkRow {
  id: number
  name: string
}

/** A row that will change; `detail` reads as the current value. */
export interface ProductBulkChangeRow extends ProductBulkRow {
  detail: string
}

/** A row the endpoint refuses (bulk-set-discount only). */
export interface ProductBulkBlockedRow extends ProductBulkRow {
  reason: string
  message: string
}

/** One merged, UI-ready bulk report (dry-run preview or the applied run). */
export interface ProductBulkPreviewReport {
  kind: ProductBulkActionKind
  dryRun: boolean
  toChange: ProductBulkChangeRow[]
  unchanged: ProductBulkRow[]
  blocked: ProductBulkBlockedRow[]
  updated: number
}

/** Splits ids into the `PRODUCT_BULK_BATCH_SIZE`-sized requests the bulk endpoints accept. */
export function chunkProductIds(ids: number[], size = PRODUCT_BULK_BATCH_SIZE): number[][] {
  const chunks: number[][] = []
  for (let index = 0; index < ids.length; index += size) {
    chunks.push(ids.slice(index, index + size))
  }
  return chunks
}

function emptyReport(kind: ProductBulkActionKind, dryRun: boolean): ProductBulkPreviewReport {
  return { kind, dryRun, toChange: [], unchanged: [], blocked: [], updated: 0 }
}

/** Normalises `bulk-update-brand` (current brand per row, `null` → none). */
export function normalizeBulkBrandResult(
  result: ProductBulkBrandUpdateResult
): ProductBulkPreviewReport {
  const report = emptyReport('brand', result.dry_run)
  report.toChange = result.to_change.map(row => ({
    id: row.id,
    name: row.name,
    detail: row.current_brand ? row.current_brand.name : 'no brand'
  }))
  report.unchanged = result.unchanged.map(({ id, name }) => ({ id, name }))
  report.updated = result.updated
  return report
}

/** Normalises `bulk-update-warranty` (current warranty text per row). */
export function normalizeBulkWarrantyResult(
  result: ProductBulkWarrantyUpdateResult
): ProductBulkPreviewReport {
  const report = emptyReport('warranty', result.dry_run)
  report.toChange = result.to_change.map(row => ({
    id: row.id,
    name: row.name,
    detail: row.current_warranty ? row.current_warranty : 'none'
  }))
  report.unchanged = result.unchanged.map(({ id, name }) => ({ id, name }))
  report.updated = result.updated
  return report
}

/** Normalises `bulk-set-discount` (all-or-nothing; carries the `blocked` rows). */
export function normalizeBulkDiscountResult(
  result: ProductBulkDiscountResult
): ProductBulkPreviewReport {
  const report = emptyReport('set-discount', result.dry_run)
  report.toChange = result.to_change.map(({ id, name }) => ({ id, name, detail: '' }))
  report.blocked = result.blocked.map(({ id, name, reason, message }) => ({
    id,
    name,
    reason,
    message
  }))
  report.updated = result.updated
  return report
}

/** Normalises `bulk-remove-discount` (rows without a discount stay unchanged). */
export function normalizeBulkDiscountRemoveResult(
  result: ProductBulkDiscountRemoveResult
): ProductBulkPreviewReport {
  const report = emptyReport('remove-discount', result.dry_run)
  report.toChange = result.to_change.map(({ id, name }) => ({ id, name, detail: '' }))
  report.unchanged = result.unchanged.map(({ id, name }) => ({ id, name }))
  report.updated = result.updated
  return report
}

/** Merges per-batch reports into one readable report. */
export function mergeBulkReports(reports: ProductBulkPreviewReport[]): ProductBulkPreviewReport {
  const merged = emptyReport(reports[0]?.kind ?? 'brand', reports.every(report => report.dryRun))
  for (const report of reports) {
    merged.toChange.push(...report.toChange)
    merged.unchanged.push(...report.unchanged)
    merged.blocked.push(...report.blocked)
    merged.updated += report.updated
  }
  return merged
}

/**
 * Pulls the `blocked` rows out of a refused bulk-set-discount error
 * (400 `blocked: [{id, name, reason, message}]`), so an apply failure is
 * still readable. Every layer of the untrusted payload is narrowed
 * structurally — no assertions.
 */
export function blockedFromError(err: unknown): ProductBulkBlockedRow[] {
  const data = isApiError(err) ? err.data : null
  const source = isRecord(data)
    ? (data.blocked ?? (isRecord(data.errors) ? data.errors.blocked : undefined))
    : null
  if (!Array.isArray(source)) return []

  const rows: ProductBulkBlockedRow[] = []
  for (const item of source) {
    if (!isRecord(item)) continue
    const { id, name, reason, message } = item
    if (typeof id === 'number' && typeof name === 'string') {
      rows.push({
        id,
        name,
        reason: typeof reason === 'string' ? reason : '',
        message: typeof message === 'string' ? message : ''
      })
    }
  }
  return rows
}
// END issue#149 cluster

export const useAdminProductStore = defineStore('adminProductsApi', () => {
  const products = ref<ProductList[]>([])
  const currentProduct = ref<ProductDetail | null>(null)
  const currentProductVariants = ref<ProductVariantList[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })

  const totalProducts = computed(() => pagination.value.count)

  async function fetchProducts(params: AdminProductListParams = {}): Promise<void> {
    loading.value = true
    error.value = null

    try {
      const { category, ...listParams } = params
      // The legacy single `category` is forwarded as the `categories` filter
      // (the backend ignores a singular `category` parameter).
      const categories = listParams.categories ?? (category !== undefined ? [category] : undefined)
      const response = await productsApi.list({
        page: params.page || pagination.value.page,
        page_size: params.page_size || pagination.value.pageSize,
        ...listParams,
        categories
      })

      products.value = response.results
      pagination.value = {
        count: response.count,
        page: params.page || pagination.value.page,
        pageSize: params.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch products'
      products.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchProductDetail(id: number): Promise<ProductDetail | null> {
    loading.value = true
    error.value = null

    try {
      const product = await productsApi.getById(id)
      currentProduct.value = product
      return product
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch product details'
      return null
    } finally {
      loading.value = false
    }
  }

  async function fetchProductVariants(productId: number): Promise<void> {
    loading.value = true
    error.value = null

    try {
      const response = await productVariantsApi.list({
        product: productId,
        page: 1,
        page_size: 200
      })
      currentProductVariants.value = response.results
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch product variants'
      currentProductVariants.value = []
    } finally {
      loading.value = false
    }
  }

  async function createProduct(data: ProductCreateRequest): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await productsApi.create(data)
      await fetchProducts({ page: 1 })
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to create product'
      return false
    } finally {
      loading.value = false
    }
  }

  async function updateProduct(id: number, data: ProductUpdateRequest): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await productsApi.update(id, data)
      await fetchProducts()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update product'
      return false
    } finally {
      loading.value = false
    }
  }

  async function deleteProduct(id: number): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await productsApi.delete(id)
      await fetchProducts()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete product'
      return false
    } finally {
      loading.value = false
    }
  }

  async function createVariant(data: ProductVariantCreateRequest): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await productVariantsApi.create(data)
      await fetchProductVariants(data.product)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to create variant'
      return false
    } finally {
      loading.value = false
    }
  }

  async function updateVariant(variantId: number, productId: number, data: ProductVariantUpdateRequest): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await productVariantsApi.update(variantId, data)
      await fetchProductVariants(productId)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update variant'
      return false
    } finally {
      loading.value = false
    }
  }

  async function deleteVariant(variantId: number, productId: number): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await productVariantsApi.delete(variantId)
      await fetchProductVariants(productId)
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete variant'
      return false
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    pagination.value.page = page
    fetchProducts({ page })
  }

  function clearError(): void {
    error.value = null
  }

  // ── Products bulk operations and price history (issue #149) ─
  // BEGIN issue#149 cluster

  const bulkBusy = ref(false)
  /** The last bulk report (dry-run preview or the applied run). */
  const bulkPreview = ref<ProductBulkPreviewReport | null>(null)

  /** Runs one bulk pass over the id batches and merges the normalised reports. */
  async function runBulkAction(
    ids: number[],
    action: ProductBulkAction,
    dryRun: boolean
  ): Promise<ProductBulkPreviewReport | null> {
    if (ids.length === 0) return null
    bulkBusy.value = true
    error.value = null

    try {
      const reports: ProductBulkPreviewReport[] = []
      for (const batch of chunkProductIds(ids)) {
        const request = { product_ids: batch, dry_run: dryRun }
        switch (action.kind) {
          case 'brand':
            reports.push(
              normalizeBulkBrandResult(
                await productsApi.bulkUpdateBrand({ ...request, brand: action.brand })
              )
            )
            break
          case 'warranty':
            reports.push(
              normalizeBulkWarrantyResult(
                await productsApi.bulkUpdateWarranty({ ...request, warranty: action.warranty })
              )
            )
            break
          case 'set-discount':
            reports.push(
              normalizeBulkDiscountResult(
                await productsApi.bulkSetDiscount({ ...request, ...action.discount })
              )
            )
            break
          case 'remove-discount':
            reports.push(
              normalizeBulkDiscountRemoveResult(await productsApi.bulkRemoveDiscount(request))
            )
            break
        }
      }

      const merged = mergeBulkReports(reports)
      bulkPreview.value = merged
      if (!dryRun) await fetchProducts()
      return merged
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to run the bulk action'
      // A refused bulk-set-discount still reports which rows blocked it.
      const blocked = blockedFromError(err)
      bulkPreview.value = blocked.length > 0
        ? { ...emptyReport(action.kind, dryRun), blocked }
        : null
      return null
    } finally {
      bulkBusy.value = false
    }
  }

  function clearBulkPreview(): void {
    bulkPreview.value = null
  }

  /** Sets or replaces one product's discount (`PUT /products/{id}/discount/`). */
  async function setProductDiscount(id: number, discount: ProductDiscountRequest): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const product = await productsApi.setDiscount(id, discount)
      if (currentProduct.value?.id === product.id) currentProduct.value = product
      await fetchProducts()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to set the discount'
      return false
    } finally {
      loading.value = false
    }
  }

  /** Clears one product's discount (`DELETE /products/{id}/discount/`). */
  async function removeProductDiscount(id: number): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const product = await productsApi.removeDiscount(id)
      if (currentProduct.value?.id === product.id) currentProduct.value = product
      await fetchProducts()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to remove the discount'
      return false
    } finally {
      loading.value = false
    }
  }

  const priceHistory = ref<ProductPriceHistoryEntry[]>([])
  const priceHistoryLoading = ref(false)
  const priceHistoryPagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })

  /** Price history page (newest first, as the endpoint orders it). */
  async function fetchPriceHistory(productId: number, page = 1, pageSize = 20): Promise<void> {
    priceHistoryLoading.value = true
    error.value = null
    try {
      const response = await productsApi.priceHistory(productId, { page, page_size: pageSize })
      priceHistory.value = response.results
      priceHistoryPagination.value = {
        count: response.count,
        page,
        pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to load the price history'
      priceHistory.value = []
    } finally {
      priceHistoryLoading.value = false
    }
  }

  function clearPriceHistory(): void {
    priceHistory.value = []
    priceHistoryPagination.value = {
      count: 0,
      page: 1,
      pageSize: 20,
      hasNext: false,
      hasPrevious: false
    }
  }
  // END issue#149 cluster

  return {
    products,
    currentProduct,
    currentProductVariants,
    loading,
    error,
    pagination,
    totalProducts,
    fetchProducts,
    fetchProductDetail,
    fetchProductVariants,
    createProduct,
    updateProduct,
    deleteProduct,
    createVariant,
    updateVariant,
    deleteVariant,
    setPage,
    clearError,
    // issue #149: bulk operations, discounts and price history
    bulkBusy,
    bulkPreview,
    runBulkAction,
    clearBulkPreview,
    setProductDiscount,
    removeProductDiscount,
    priceHistory,
    priceHistoryLoading,
    priceHistoryPagination,
    fetchPriceHistory,
    clearPriceHistory
  }
})
