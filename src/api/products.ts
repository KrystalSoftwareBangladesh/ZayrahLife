import http from './http'
import type {
  AttributeFacet,
  CatalogPageResponse,
  CatalogProductListParams,
  PaginatedResponse,
  ProductBrandRef,
  ProductBulkBrandUpdateRequest,
  ProductBulkBrandUpdateResult,
  ProductBulkDiscountRequest,
  ProductBulkDiscountRemoveResult,
  ProductBulkDiscountResult,
  ProductBulkWarrantyUpdateRequest,
  ProductBulkWarrantyUpdateResult,
  ProductCreateRequest,
  ProductCreateUpdateResponse,
  ProductDetail,
  ProductDiscountRequest,
  ProductIdsRequest,
  ProductList,
  ProductOverviewReport,
  ProductPriceHistoryEntry,
  ProductPriceHistoryParams,
  ProductUpdateRequest,
  ProductVariantCreateRequest,
  ProductVariantList,
  ProductVariantListParams,
  ProductVariantUpdateRequest,
  ReportEnvelope,
  RestockInsightReport,
  TopSellingProductsReport
} from './types'

/**
 * Serialises the storefront catalog query.
 *
 * `categories`/`brands` are sent comma-separated (`categories=1,2`); the
 * singular `category` parameter the list call used to send is silently
 * ignored by the backend (read-only probes against the shared API: a
 * bogus `category` value is accepted untouched, while `categories`/`brands`
 * values are parsed and rejected when not integer ids).
 */
function buildProductQueryString(params: CatalogProductListParams): string {
  const query = new URLSearchParams()

  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)
  if (params.categories?.length) query.set('categories', params.categories.join(','))
  if (params.brands?.length) query.set('brands', params.brands.join(','))
  if (params.is_zero !== undefined) query.set('is_zero', String(params.is_zero))
  if (params.is_out_of_stock !== undefined) query.set('is_out_of_stock', String(params.is_out_of_stock))
  if (params.is_upcoming !== undefined) query.set('is_upcoming', String(params.is_upcoming))
  if (params.has_image !== undefined) query.set('has_image', String(params.has_image))
  if (params.has_category !== undefined) query.set('has_category', String(params.has_category))
  if (params.has_warranty !== undefined) query.set('has_warranty', String(params.has_warranty))
  if (params.on_sale !== undefined) query.set('on_sale', String(params.on_sale))
  if (params.min_price !== undefined) query.set('min_price', String(params.min_price))
  if (params.max_price !== undefined) query.set('max_price', String(params.max_price))
  if (params.campaign) query.set('campaign', params.campaign)

  if (params.attributes) {
    for (const [attributeSlug, valueSlugs] of Object.entries(params.attributes)) {
      if (attributeSlug && valueSlugs.length > 0) {
        query.set(`attr_${attributeSlug}`, valueSlugs.join(','))
      }
    }
  }

  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

function buildVariantQueryString(params: ProductVariantListParams): string {
  const query = new URLSearchParams()

  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)
  if (params.product !== undefined) query.set('product', String(params.product))

  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/** Serialises the optional period parameters of the report endpoints. */
function buildReportQuery(params: Record<string, number | undefined>): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

export const productsApi = {
  async list(params: CatalogProductListParams = {}): Promise<CatalogPageResponse<ProductList>> {
    const queryString = buildProductQueryString(params)
    return http.get<CatalogPageResponse<ProductList>>(`/api/v1/products/${queryString}`)
  },

  /**
   * Filterable attribute facets for the products matching the same query as
   * `list` (search/categories/brands/flags/price/on-sale and the
   * `attr_<slug>` selections). The counts are disjunctive and the response
   * is an unpaginated `AttributeFacet[]`.
   */
  async attributeFacets(params: CatalogProductListParams = {}): Promise<AttributeFacet[]> {
    const queryString = buildProductQueryString(params)
    return http.get<AttributeFacet[]>(`/api/v1/products/attribute-facets/${queryString}`)
  },

  async getById(id: number): Promise<ProductDetail> {
    return http.get<ProductDetail>(`/api/v1/products/${id}/`)
  },

  async create(data: ProductCreateRequest): Promise<ProductCreateUpdateResponse> {
    return http.post<ProductCreateUpdateResponse>('/api/v1/products/', data)
  },

  async update(id: number, data: ProductUpdateRequest): Promise<ProductCreateUpdateResponse> {
    return http.patch<ProductCreateUpdateResponse>(`/api/v1/products/${id}/`, data)
  },

  async delete(id: number): Promise<void> {
    return http.delete(`/api/v1/products/${id}/`)
  },

  // ── Products bulk operations and price history (issue #149) ─

  /**
   * Sets (or clears) the brand of 1-100 products, all-or-nothing
   * (`POST /api/v1/products/bulk-update-brand/`). Products that already
   * carry the target brand are reported under `unchanged`. With `dry_run`
   * nothing is changed and the same report is returned.
   */
  async bulkUpdateBrand(request: ProductBulkBrandUpdateRequest): Promise<ProductBulkBrandUpdateResult> {
    return http.post<ProductBulkBrandUpdateResult>('/api/v1/products/bulk-update-brand/', request)
  },

  /** Bulk warranty text (empty string clears it) (`POST .../bulk-update-warranty/`). */
  async bulkUpdateWarranty(
    request: ProductBulkWarrantyUpdateRequest
  ): Promise<ProductBulkWarrantyUpdateResult> {
    return http.post<ProductBulkWarrantyUpdateResult>('/api/v1/products/bulk-update-warranty/', request)
  },

  /**
   * Gives 1-100 products the same discount, all-or-nothing
   * (`POST .../bulk-set-discount/`). With `dry_run` the report (including
   * `blocked` rows) comes back as a 200 and nothing is written; without it
   * a blocked product makes the request a 400.
   */
  async bulkSetDiscount(request: ProductBulkDiscountRequest): Promise<ProductBulkDiscountResult> {
    return http.post<ProductBulkDiscountResult>('/api/v1/products/bulk-set-discount/', request)
  },

  /** Clears the discount of 1-100 products (`POST .../bulk-remove-discount/`). */
  async bulkRemoveDiscount(request: ProductIdsRequest): Promise<ProductBulkDiscountRemoveResult> {
    return http.post<ProductBulkDiscountRemoveResult>('/api/v1/products/bulk-remove-discount/', request)
  },

  /** Sets or replaces one product's discount (`PUT .../{id}/discount/`); returns the product. */
  async setDiscount(id: number, data: ProductDiscountRequest): Promise<ProductDetail> {
    return http.put<ProductDetail>(`/api/v1/products/${id}/discount/`, data)
  },

  /** Clears one product's discount (`DELETE .../{id}/discount/`); returns the product. */
  async removeDiscount(id: number): Promise<ProductDetail> {
    return http.delete<ProductDetail>(`/api/v1/products/${id}/discount/`)
  },

  /** Every price change of one product, newest first (`GET .../{id}/price-history/`). */
  async priceHistory(
    id: number,
    params: ProductPriceHistoryParams = {}
  ): Promise<PaginatedResponse<ProductPriceHistoryEntry>> {
    const query = new URLSearchParams()
    if (params.page) query.set('page', String(params.page))
    if (params.page_size) query.set('page_size', String(params.page_size))
    const queryStr = query.toString()
    return http.get<PaginatedResponse<ProductPriceHistoryEntry>>(
      `/api/v1/products/${id}/price-history/${queryStr ? `?${queryStr}` : ''}`
    )
  },
  // ── End products bulk operations and price history (issue #149)

  // ── Reporting (issue #129) ───────────────────────────────────

  /** Best sellers by sold units for the period (`GET /api/v1/products/top-selling/`). */
  async topSelling(days?: number): Promise<ReportEnvelope<TopSellingProductsReport>> {
    return http.get<ReportEnvelope<TopSellingProductsReport>>(
      `/api/v1/products/top-selling/${buildReportQuery({ days })}`
    )
  },

  /**
   * Catalog figures for the dashboard attention panel
   * (`GET /api/v1/products/reports/overview/`), answered bare (no
   * `{ success, data }` envelope).
   */
  async reportsOverview(): Promise<ProductOverviewReport> {
    return http.get<ProductOverviewReport>('/api/v1/products/reports/overview/')
  },

  /** Products selling fast against low stock (`GET /api/v1/products/reports/restock-insight/`). */
  async restockInsight(
    params: { days?: number; cover_days?: number } = {}
  ): Promise<ReportEnvelope<RestockInsightReport>> {
    return http.get<ReportEnvelope<RestockInsightReport>>(
      `/api/v1/products/reports/restock-insight/${buildReportQuery(params)}`
    )
  }
}

export const productVariantsApi = {
  async list(params: ProductVariantListParams = {}): Promise<PaginatedResponse<ProductVariantList>> {
    const queryString = buildVariantQueryString(params)
    return http.get<PaginatedResponse<ProductVariantList>>(`/api/v1/product-variants/${queryString}`)
  },

  async create(data: ProductVariantCreateRequest): Promise<ProductVariantList> {
    return http.post<ProductVariantList>('/api/v1/product-variants/', data)
  },

  async update(id: number, data: ProductVariantUpdateRequest): Promise<ProductVariantList> {
    return http.patch<ProductVariantList>(`/api/v1/product-variants/${id}/`, data)
  },

  async delete(id: number): Promise<void> {
    return http.delete(`/api/v1/product-variants/${id}/`)
  }
}

/** Brands (product domain); used e.g. for campaign selection pickers. */
export const brandsApi = {
  async list(params: { page?: number; page_size?: number; search?: string } = {}): Promise<PaginatedResponse<ProductBrandRef>> {
    const query = new URLSearchParams()
    if (params.page) query.set('page', String(params.page))
    if (params.page_size) query.set('page_size', String(params.page_size))
    if (params.search) query.set('search', params.search)
    const queryStr = query.toString()
    return http.get<PaginatedResponse<ProductBrandRef>>(`/api/v1/brands/${queryStr ? `?${queryStr}` : ''}`)
  }
}

export default productsApi
