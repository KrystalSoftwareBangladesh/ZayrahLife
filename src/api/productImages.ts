import http from './http'
import type {
  PaginatedResponse,
  ProductImageBulkOptimization,
  ProductImageBulkOptimizationRun,
  ProductImageBulkOptimizationStatus,
  ProductImageBulkUploadItem,
  ProductImageDetail,
  ProductImageList,
  ProductImageListParams,
  ProductImageOptimization,
  ProductImageResolutionRecalc,
  ProductImageResolutionRecalcStatus,
  ProductImageSummary,
  ProductImageUpdateRequest,
  ProductImageUploadRequest
} from './types'

const BASE = '/api/v1/product-images'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

/**
 * The shared client JSON-encodes every request body, so multipart uploads go
 * through its raw request pipeline (same bearer token and 401 refresh) with a
 * serialized `FormData` blob instead. Errors are rethrown in the same
 * `{ message, status, data }` shape `http` uses, so `formatApiError` applies.
 */
interface RawRequestClient {
  requestRaw: (
    _endpoint: string,
    _config: { method: string; body?: Blob; headers?: Record<string, string> }
  ) => Promise<globalThis.Response>
}

async function postForm<T>(endpoint: string, form: FormData): Promise<T> {
  // Serialising through `Response` yields a blob whose type carries the
  // multipart boundary the server needs to parse the body.
  const body = await new globalThis.Response(form).blob()
  const client = http as unknown as RawRequestClient
  const response = await client.requestRaw(endpoint, {
    method: 'POST',
    body,
    headers: { 'Content-Type': body.type }
  })

  if (!response.ok) {
    let errorData: Record<string, unknown> | null = null
    try {
      errorData = (await response.json()) as Record<string, unknown>
    } catch {
      errorData = null
    }
    throw {
      message: errorData?.detail || errorData?.message || 'Request failed',
      status: response.status,
      data: errorData
    }
  }

  if (response.status === 204) return {} as T
  return (await response.json()) as T
}

/** The backend may wrap list payloads or return them as a plain array. */
function unwrapList<T>(data: T[] | { results: T[] }): T[] {
  return Array.isArray(data) ? data : data.results
}

export const productImagesApi = {
  /** A product's gallery (ID or slug), ordered by `display_order`. Collects every page. */
  async listForProduct(productId: number | string): Promise<ProductImageList[]> {
    const images: ProductImageList[] = []
    let page = 1

    while (page <= 50) {
      const response = await http.get<PaginatedResponse<ProductImageList> | ProductImageList[]>(
        `/api/v1/products/${productId}/product-images/${buildQuery({ page, page_size: 100 })}`
      )
      const pageItems = Array.isArray(response) ? response : (response.results ?? [])
      images.push(...pageItems)
      if (Array.isArray(response) || !response.next) break
      page += 1
    }

    return images
  },

  /** Paginated image library across products (`products` takes IDs/slugs, comma-separated). */
  async list(params: ProductImageListParams = {}): Promise<PaginatedResponse<ProductImageList>> {
    return http.get<PaginatedResponse<ProductImageList>>(`${BASE}/${buildQuery(params)}`)
  },

  /** Aggregate counters behind the library filters. */
  async summary(params: Pick<ProductImageListParams, 'products' | 'is_high_resolution' | 'is_ratio_mismatch'> = {}): Promise<ProductImageSummary> {
    return http.get<ProductImageSummary>(`${BASE}/summary/${buildQuery(params)}`)
  },

  async getById(id: number): Promise<ProductImageDetail> {
    return http.get<ProductImageDetail>(`${BASE}/${id}/`)
  },

  /** Multipart upload; the first image of a product becomes the default. */
  async upload(data: ProductImageUploadRequest): Promise<ProductImageDetail> {
    const form = new FormData()
    form.append('product', String(data.product))
    form.append('image', data.image)
    if (data.alt_text !== undefined) form.append('alt_text', data.alt_text)
    if (data.display_order !== undefined) form.append('display_order', String(data.display_order))
    if (data.is_default !== undefined) form.append('is_default', String(data.is_default))

    return postForm<ProductImageDetail>(`${BASE}/`, form)
  },

  /**
   * Multipart bulk upload for one product (1–10 images per request).
   * Indexed fields: `images[0][image]`, `images[0][alt_text]`, …
   */
  async bulkUpload(productId: number, images: ProductImageBulkUploadItem[]): Promise<ProductImageDetail[]> {
    const form = new FormData()
    form.append('product', String(productId))

    images.forEach((item, index) => {
      form.append(`images[${index}][image]`, item.image)
      if (item.alt_text !== undefined) form.append(`images[${index}][alt_text]`, item.alt_text)
      if (item.display_order !== undefined) form.append(`images[${index}][display_order]`, String(item.display_order))
      if (item.is_default !== undefined) form.append(`images[${index}][is_default]`, String(item.is_default))
    })

    const data = await postForm<ProductImageDetail[] | { results: ProductImageDetail[] }>(
      `${BASE}/bulk-upload/`,
      form
    )
    return unwrapList(data)
  },

  /** Metadata update; `is_default: true` unsets the previous default. */
  async update(id: number, data: ProductImageUpdateRequest): Promise<ProductImageDetail> {
    return http.patch<ProductImageDetail>(`${BASE}/${id}/`, data)
  },

  /** Soft delete (204); deleting the default promotes the next image. */
  async remove(id: number): Promise<void> {
    await http.delete(`${BASE}/${id}/`)
  },

  /** Marks the image as default and clears the previous default. */
  async setDefault(id: number): Promise<ProductImageDetail> {
    return http.post<ProductImageDetail>(`${BASE}/${id}/set-default/`)
  },

  /** Moves the image to a zero-based position; returns the reordered gallery. */
  async reorder(id: number, displayOrder: number): Promise<ProductImageList[]> {
    const data = await http.post<ProductImageList[] | { results: ProductImageList[] }>(
      `${BASE}/${id}/reorder/`,
      { display_order: displayOrder }
    )
    return unwrapList(data)
  },

  /** Swaps the file while preserving metadata and the default flag. */
  async replaceImage(id: number, image: File): Promise<ProductImageDetail> {
    const form = new FormData()
    form.append('image', image)
    return postForm<ProductImageDetail>(`${BASE}/${id}/replace-image/`, form)
  },

  /** Resizes the image so its largest dimension is at most 500px. */
  async optimize(id: number): Promise<ProductImageOptimization> {
    return http.post<ProductImageOptimization>(`${BASE}/${id}/optimize/`)
  },

  /** Optimizes up to 100 images by ID (`?ids=1,2,3`); per-image failures do not abort. */
  async bulkOptimize(ids: number[]): Promise<ProductImageBulkOptimization> {
    return http.post<ProductImageBulkOptimization>(`${BASE}/bulk-optimize/${buildQuery({ ids: ids.join(',') })}`)
  },

  /** Queues one Celery task per image; poll `bulkOptimizeStatus` with the `run_id`. */
  async bulkOptimizeAsync(ids: number[]): Promise<ProductImageBulkOptimizationRun> {
    return http.post<ProductImageBulkOptimizationRun>(`${BASE}/bulk-optimize/async/${buildQuery({ ids: ids.join(',') })}`)
  },

  async bulkOptimizeStatus(runId: string): Promise<ProductImageBulkOptimizationStatus> {
    return http.get<ProductImageBulkOptimizationStatus>(`${BASE}/bulk-optimize/status/${buildQuery({ run_id: runId })}`)
  },

  /** Queues a background run that recomputes width/height for every image (202). */
  async recalculateResolution(): Promise<ProductImageResolutionRecalc> {
    return http.post<ProductImageResolutionRecalc>(`${BASE}/recalculate-resolution/`)
  },

  async recalculateResolutionStatus(runId: string): Promise<ProductImageResolutionRecalcStatus> {
    return http.get<ProductImageResolutionRecalcStatus>(`${BASE}/recalculate-resolution/status/${buildQuery({ run_id: runId })}`)
  }
}

export default productImagesApi
