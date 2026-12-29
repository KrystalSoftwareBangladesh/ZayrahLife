import http from './http'
import type {
  PaginatedResponse,
  PriceComparison,
  PriceWatchCompetitor,
  PriceWatchCompetitorInput,
  PriceWatchCompetitorListParams,
  PriceWatchLinkListParams,
  PriceWatchProductLink,
  PriceWatchProductLinkInput,
  PriceWatchRefreshResult,
  PriceWatchSnapshot,
  PriceWatchSnapshotListParams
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
 * Competitor price watch (`/api/v1/price-watch/`).
 *
 * Three surfaces (verified read-only against `price_watch_api`):
 * competitors, competitor product links and the per-product price
 * comparison. Recording a link never fetches a price — the URL is
 * stored and a background task fetches it later; the manual
 * `refresh` action only queues that fetch (202).
 */
export const competitorsApi = {
  /** Filterable by `is_active`/`fetcher_type`; searches `name`, `website`. */
  async list(params: PriceWatchCompetitorListParams = {}): Promise<PaginatedResponse<PriceWatchCompetitor>> {
    return http.get<PaginatedResponse<PriceWatchCompetitor>>(`/api/v1/price-watch/competitors/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<PriceWatchCompetitor> {
    return http.get<PriceWatchCompetitor>(`/api/v1/price-watch/competitors/${id}/`)
  },

  async create(data: PriceWatchCompetitorInput): Promise<PriceWatchCompetitor> {
    return http.post<PriceWatchCompetitor>('/api/v1/price-watch/competitors/', data)
  },

  /** The name must stay unique among non-deleted competitors. */
  async update(id: number, data: Partial<PriceWatchCompetitorInput>): Promise<PriceWatchCompetitor> {
    return http.patch<PriceWatchCompetitor>(`/api/v1/price-watch/competitors/${id}/`, data)
  },

  /** Soft delete (204). */
  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/price-watch/competitors/${id}/`)
  }
}

export const productLinksApi = {
  /** Filterable by `product`/`competitor`/`is_active`; searches url and names. */
  async list(params: PriceWatchLinkListParams = {}): Promise<PaginatedResponse<PriceWatchProductLink>> {
    return http.get<PaginatedResponse<PriceWatchProductLink>>(`/api/v1/price-watch/product-links/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<PriceWatchProductLink> {
    return http.get<PriceWatchProductLink>(`/api/v1/price-watch/product-links/${id}/`)
  },

  /** Records the URL only — no price is fetched at create time. */
  async create(data: PriceWatchProductLinkInput): Promise<PriceWatchProductLink> {
    return http.post<PriceWatchProductLink>('/api/v1/price-watch/product-links/', data)
  },

  /** One active link per product + competitor (validated server-side). */
  async update(id: number, data: Partial<PriceWatchProductLinkInput>): Promise<PriceWatchProductLink> {
    return http.patch<PriceWatchProductLink>(`/api/v1/price-watch/product-links/${id}/`, data)
  },

  /** Soft delete (204). */
  async remove(id: number): Promise<void> {
    await http.delete(`/api/v1/price-watch/product-links/${id}/`)
  },

  /**
   * Queues a background re-fetch; the response is `202` and the fetch
   * never happens inside the request. Needs the custom
   * `refresh_competitor_prices` permission.
   */
  async refresh(id: number): Promise<PriceWatchRefreshResult> {
    return http.post<PriceWatchRefreshResult>(`/api/v1/price-watch/product-links/${id}/refresh/`)
  },

  /** The link's fetch history — every attempt, failures included, newest first. */
  async snapshots(id: number, params: PriceWatchSnapshotListParams = {}): Promise<PaginatedResponse<PriceWatchSnapshot>> {
    return http.get<PaginatedResponse<PriceWatchSnapshot>>(`/api/v1/price-watch/product-links/${id}/snapshots/${buildQuery(params)}`)
  }
}

export const priceComparisonApi = {
  /**
   * Our price next to every linked competitor's latest known price.
   * Deltas are computed by the backend and displayed as-is; a missing
   * price stays `null` (rendered `—`, never 0).
   */
  async getForProduct(productId: number): Promise<PriceComparison> {
    return http.get<PriceComparison>(`/api/v1/price-watch/products/${productId}/prices/`)
  }
}

export const priceWatchApi = {
  competitors: competitorsApi,
  links: productLinksApi,
  comparison: priceComparisonApi
}

export default priceWatchApi
