import http from './http'
import type {
  ApiError,
  BlogCategoryCount,
  BlogMostViewedPost,
  BlogPageResponse,
  BlogPostCategoriesAddRequest,
  BlogPostDetail,
  BlogPostListItem,
  BlogPostListParams,
  BlogPostTagsAddRequest,
  BlogPostWriteRequest,
  BlogTagCount,
  BlogTagDetail,
  BlogTagFixNamesResult,
  BlogTagListItem,
  BlogTagListParams,
  BlogTagRef,
  BlogTagWriteRequest,
  TokenRefreshResponse
} from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://apizayrahlife.rkshaon.info'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

function toFormData(data: BlogPostWriteRequest): FormData {
  const form = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    // Id lists arrive as repeated keys; DRF's many-relation field reads them
    // back with `parse_html_list` semantics.
    if (Array.isArray(value)) {
      value.forEach(item => form.append(key, String(item)))
      return
    }
    if (value instanceof File) form.append(key, value)
    else form.append(key, String(value))
  })
  return form
}

/**
 * A post write with a cover image needs `multipart/form-data` (the image
 * field is a file), which the shared JSON-only client cannot send and which
 * is owned outside this feature. This mirrors its bearer-token and refresh
 * handling for the upload calls only; the JSON calls go through `http` as
 * everywhere else. (Same pattern as `src/api/banners.ts`; a later issue adds
 * `postForm` to the HTTP client and consolidates.)
 */
async function sendForm<T>(method: 'POST' | 'PATCH' | 'PUT', endpoint: string, form: FormData): Promise<T> {
  const send = (token: string | null): Promise<globalThis.Response> =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form
    })

  const expired: ApiError = { message: 'Session expired', status: 401 }
  let response = await send(localStorage.getItem('accessToken'))

  if (response.status === 401) {
    const refreshToken = localStorage.getItem('refreshToken')
    if (!refreshToken) {
      http.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      throw expired
    }
    let tokens: TokenRefreshResponse
    try {
      tokens = await http.post<TokenRefreshResponse>('/api/v1/auth/refresh/', { refresh: refreshToken })
    } catch (err) {
      http.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      throw err
    }
    localStorage.setItem('accessToken', tokens.access)
    response = await send(tokens.access)
    if (response.status === 401) {
      http.clearTokens()
      window.dispatchEvent(new CustomEvent('auth:logout'))
      throw expired
    }
  }

  if (!response.ok) {
    let errorData: { detail?: string; message?: string } | null = null
    try {
      errorData = await response.json()
    } catch {
      errorData = null
    }
    const error: ApiError = {
      message: errorData?.detail || errorData?.message || 'Request failed',
      status: response.status,
      data: errorData
    }
    throw error
  }

  if (response.status === 204) return {} as T
  return response.json()
}

export const blogApi = {
  // ── Posts ─────────────────────────────────────────────────────

  /** Public: published posts only, unless the caller may view drafts. */
  async listPosts(params: BlogPostListParams = {}): Promise<BlogPageResponse<BlogPostListItem>> {
    return http.get<BlogPageResponse<BlogPostListItem>>(`/api/v1/blog/posts/${buildQuery(params)}`)
  },

  /** Public; the lookup accepts the id or the slug. A read records a view. */
  async getPost(idOrSlug: number | string): Promise<BlogPostDetail> {
    return http.get<BlogPostDetail>(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/`)
  },

  /** A new post is always a draft with a generated slug (201 → detail). */
  async createPost(data: BlogPostWriteRequest): Promise<BlogPostDetail> {
    if (data.featured_image instanceof File) {
      return sendForm('POST', '/api/v1/blog/posts/', toFormData(data))
    }
    return http.post<BlogPostDetail>('/api/v1/blog/posts/', data)
  },

  /** Never moves the post between draft and published (200 → detail). */
  async updatePost(idOrSlug: number | string, data: BlogPostWriteRequest): Promise<BlogPostDetail> {
    const endpoint = `/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/`
    if (data.featured_image instanceof File) {
      return sendForm('PATCH', endpoint, toFormData(data))
    }
    return http.patch<BlogPostDetail>(endpoint, data)
  },

  /** Soft delete (204). */
  async deletePost(idOrSlug: number | string): Promise<void> {
    await http.delete(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/`)
  },

  /** Publishes a draft and stamps `published_at` (needs `publish_blog_post`). */
  async publishPost(idOrSlug: number | string): Promise<BlogPostDetail> {
    return http.post<BlogPostDetail>(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/publish/`)
  },

  /** Returns a published post to draft and clears `published_at`. */
  async unpublishPost(idOrSlug: number | string): Promise<BlogPostDetail> {
    return http.post<BlogPostDetail>(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/unpublish/`)
  },

  /** Public: the post's tags as a plain, unpaginated list ordered by name. */
  async listPostTags(idOrSlug: number | string): Promise<BlogTagRef[]> {
    return http.get<BlogTagRef[]>(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/tags/`)
  },

  /** Adds tags to a post (200 → detail). */
  async addPostTags(idOrSlug: number | string, data: BlogPostTagsAddRequest): Promise<BlogPostDetail> {
    return http.post<BlogPostDetail>(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/tags/add/`, data)
  },

  /** Removes one tag from a post (200 → detail). */
  async removePostTag(idOrSlug: number | string, tagId: number): Promise<BlogPostDetail> {
    return http.delete<BlogPostDetail>(
      `/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/tags/${tagId}/`
    )
  },

  /** Adds categories to a post (200 → detail). */
  async addPostCategories(idOrSlug: number | string, data: BlogPostCategoriesAddRequest): Promise<BlogPostDetail> {
    return http.post<BlogPostDetail>(`/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/categories/`, data)
  },

  /** Removes one category from a post (200 → detail). */
  async removePostCategory(idOrSlug: number | string, categoryId: number): Promise<BlogPostDetail> {
    return http.delete<BlogPostDetail>(
      `/api/v1/blog/posts/${encodeURIComponent(idOrSlug)}/categories/${categoryId}/`
    )
  },

  /** Public: blog categories with their published-post counts, busiest first. */
  async listBlogCategories(params: { page?: number; page_size?: number } = {}): Promise<BlogPageResponse<BlogCategoryCount>> {
    return http.get<BlogPageResponse<BlogCategoryCount>>(`/api/v1/blog/posts/categories/${buildQuery(params)}`)
  },

  /** Public: published posts ranked by `view_count`, most-viewed first. */
  async listMostViewed(params: { page?: number; page_size?: number } = {}): Promise<BlogPageResponse<BlogMostViewedPost>> {
    return http.get<BlogPageResponse<BlogMostViewedPost>>(`/api/v1/blog/posts/most-viewed/${buildQuery(params)}`)
  },

  // ── Tags ─────────────────────────────────────────────────────

  /** Public: active tags only, unless the caller manages them. */
  async listTags(params: BlogTagListParams = {}): Promise<BlogPageResponse<BlogTagListItem>> {
    return http.get<BlogPageResponse<BlogTagListItem>>(`/api/v1/blog/tags/${buildQuery(params)}`)
  },

  async getTag(id: number): Promise<BlogTagDetail> {
    return http.get<BlogTagDetail>(`/api/v1/blog/tags/${id}/`)
  },

  /** Creates a tag; the slug is generated (201 → detail). */
  async createTag(data: BlogTagWriteRequest): Promise<BlogTagDetail> {
    return http.post<BlogTagDetail>('/api/v1/blog/tags/', data)
  },

  /** Renames a tag; the slug is kept so existing links keep working. */
  async updateTag(id: number, data: BlogTagWriteRequest): Promise<BlogTagDetail> {
    return http.patch<BlogTagDetail>(`/api/v1/blog/tags/${id}/`, data)
  },

  /** Soft delete (204). */
  async deleteTag(id: number): Promise<void> {
    await http.delete(`/api/v1/blog/tags/${id}/`)
  },

  /** Public: tags with their published-post counts, busiest first. */
  async listTagCounts(params: { page?: number; page_size?: number } = {}): Promise<BlogPageResponse<BlogTagCount>> {
    return http.get<BlogPageResponse<BlogTagCount>>(`/api/v1/blog/tags/counts/${buildQuery(params)}`)
  },

  /**
   * Rewrites one tag's name so it satisfies today's name rule (200 → detail).
   * `400` when nothing usable remains or the fixed name is taken.
   */
  async fixTagName(id: number): Promise<BlogTagDetail> {
    return http.post<BlogTagDetail>(`/api/v1/blog/tags/${id}/fix-name/`)
  },

  /** Bulk name-fix run; scope it with `ids`/`slugs` query values. */
  async fixTagNames(params: { ids?: number[]; slugs?: string[] } = {}): Promise<BlogTagFixNamesResult> {
    const query = new URLSearchParams()
    ;(params.ids ?? []).forEach(id => query.append('ids', String(id)))
    ;(params.slugs ?? []).forEach(slug => query.append('slugs', slug))
    const queryStr = query.toString()
    return http.post<BlogTagFixNamesResult>(`/api/v1/blog/tags/fix-names/${queryStr ? `?${queryStr}` : ''}`)
  }
}

export default blogApi
