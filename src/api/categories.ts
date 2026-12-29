import http from './http'
import type {
  Category,
  CategoryBulkDeleteRequest,
  CategoryBulkDeleteResponse,
  CategoryCreateRequest,
  CategoryImportKind,
  CategoryImportResult,
  CategoryPriceRange,
  CategoryTreeNode,
  CategoryUpdateRequest,
  CategoryListParams,
  PaginatedResponse
} from './types'

function buildQueryString(params: CategoryListParams): string {
  const query = new URLSearchParams()

  if (params.page) query.set('page', String(params.page))
  if (params.page_size) query.set('page_size', String(params.page_size))
  if (params.search) query.set('search', params.search)
  if (params.ordering) query.set('ordering', params.ordering)
  if (params.parent !== undefined) query.set('parent', String(params.parent))
  if (params.is_active !== undefined) query.set('is_active', String(params.is_active))

  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/** Shared `ids`/`slugs`/`is_menu` selectors of the navigation actions. */
export interface CategoryNavigationParams {
  ids?: number[]
  slugs?: string[]
  is_menu?: boolean
}

function buildNavigationQuery(params: CategoryNavigationParams): URLSearchParams {
  const query = new URLSearchParams()

  if (params.ids?.length) query.set('ids', params.ids.join(','))
  if (params.slugs?.length) query.set('slugs', params.slugs.join(','))
  if (params.is_menu !== undefined) query.set('is_menu', String(params.is_menu))

  return query
}

function buildNavigationQueryString(params: CategoryNavigationParams): string {
  const queryStr = buildNavigationQuery(params).toString()
  return queryStr ? `?${queryStr}` : ''
}

/** The navigation endpoints answer with a bare array or a page envelope. */
function toTreeNodes(envelope: PaginatedResponse<CategoryTreeNode> | CategoryTreeNode[]): CategoryTreeNode[] {
  return Array.isArray(envelope) ? envelope : (envelope.results ?? [])
}

export const categoriesApi = {
  async list(params: CategoryListParams = {}): Promise<PaginatedResponse<Category>> {
    const queryString = buildQueryString(params)
    return http.get<PaginatedResponse<Category>>(`/api/v1/categories/${queryString}`)
  },

  /** One category by id **or** slug (`GET /api/v1/categories/{id-or-slug}/`). */
  async getById(id: number | string): Promise<Category> {
    return http.get<Category>(`/api/v1/categories/${encodeURIComponent(String(id))}/`)
  },

  /** Root categories (`GET /api/v1/categories/roots/`), all pages merged. */
  async roots(params: CategoryNavigationParams = {}): Promise<CategoryTreeNode[]> {
    const nodes: CategoryTreeNode[] = []
    let page = 1

    while (true) {
      const query = buildNavigationQuery(params)
      query.set('page', String(page))
      query.set('page_size', '200')
      const envelope = await http.get<PaginatedResponse<CategoryTreeNode> | CategoryTreeNode[]>(
        `/api/v1/categories/roots/?${query.toString()}`
      )
      nodes.push(...toTreeNodes(envelope))
      if (Array.isArray(envelope) || !envelope.next || page >= 50) break
      page += 1
    }

    return nodes
  },

  /**
   * Direct children of the given categories
   * (`GET /api/v1/categories/children/?ids=`). At least one id or slug is
   * required by the backend.
   */
  async children(params: CategoryNavigationParams): Promise<CategoryTreeNode[]> {
    const queryString = buildNavigationQueryString(params)
    const envelope = await http.get<PaginatedResponse<CategoryTreeNode> | CategoryTreeNode[]>(
      `/api/v1/categories/children/${queryString}`
    )
    return toTreeNodes(envelope)
  },

  /**
   * Selling-price bounds of a category and its descendants
   * (`GET /api/v1/categories/{id-or-slug}/price-range/`); both values are
   * `null` when the category holds no storefront-visible product.
   */
  async priceRange(idOrSlug: number | string): Promise<CategoryPriceRange> {
    return http.get<CategoryPriceRange>(
      `/api/v1/categories/${encodeURIComponent(String(idOrSlug))}/price-range/`
    )
  },

  async create(data: CategoryCreateRequest): Promise<Category> {
    return http.post<Category>('/api/v1/categories/', data)
  },

  async update(id: number, data: CategoryUpdateRequest): Promise<Category> {
    return http.patch<Category>(`/api/v1/categories/${id}/`, data)
  },

  async delete(id: number): Promise<void> {
    return http.delete(`/api/v1/categories/${id}/`)
  },

  // ── Categories import and bulk delete (issue #146) ─────────

  /**
   * Import categories from a CSV/JSON/XLSX file
   * (`POST /api/v1/categories/import-{kind}/`, multipart).
   */
  async importCategories(kind: CategoryImportKind, file: File): Promise<CategoryImportResult> {
    const form = new FormData()
    form.append('file', file)
    return http.postForm<CategoryImportResult>(`/api/v1/categories/import-${kind}/`, form)
  },

  /**
   * Delete several categories under the single-delete rule
   * (`POST /api/v1/categories/bulk-delete/`, at most 100 ids per request).
   * With `dry_run` nothing is deleted and the response is the preview report.
   */
  async bulkDelete(request: CategoryBulkDeleteRequest): Promise<CategoryBulkDeleteResponse> {
    return http.post<CategoryBulkDeleteResponse>('/api/v1/categories/bulk-delete/', request)
  }
  // ── End categories import and bulk delete (issue #146) ─────
}

export default categoriesApi
