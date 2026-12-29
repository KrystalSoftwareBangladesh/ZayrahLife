import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { blogApi } from '@/api/blog'
import type {
  BlogPageResponse,
  BlogPostDetail,
  BlogPostListItem
} from '@/api/types'
import { BLOG_PAGE_SIZE, BLOG_RELATED_SIZE, useBlogStore } from '@/stores/blog'
import { apiError } from '../helpers'

vi.mock('@/api/blog', () => ({
  blogApi: {
    listPosts: vi.fn(),
    getPost: vi.fn(),
    listPostTags: vi.fn(),
    listBlogCategories: vi.fn(),
    listTagCounts: vi.fn(),
    listMostViewed: vi.fn()
  }
}))

function page<T>(results: T[]): BlogPageResponse<T> {
  return {
    count: results.length,
    next: null,
    previous: null,
    total_pages: results.length > 0 ? 1 : 0,
    current_page: 1,
    results
  }
}

function postRow(overrides: Partial<BlogPostListItem> = {}): BlogPostListItem {
  return {
    id: 1,
    title: 'Hello',
    slug: 'hello',
    summary: '',
    card_summary: 'Hello',
    status: 'PUBLISHED',
    published_at: '2026-01-01T00:00:00Z',
    featured_image: null,
    featured_image_alt_text: '',
    categories: [],
    created_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

function postDetail(overrides: Partial<BlogPostDetail> = {}): BlogPostDetail {
  return {
    id: 1,
    title: 'Hello',
    slug: 'hello',
    summary: '',
    content: '<p>Body</p>',
    status: 'PUBLISHED',
    published_at: '2026-01-01T00:00:00Z',
    featured_image: null,
    featured_image_alt_text: '',
    categories: [],
    seo_title: '',
    seo_description: '',
    seo_focus_keyword: '',
    seo_noindex: false,
    seo_nofollow: false,
    view_count: 3,
    legacy_id: null,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    created_by: 'Admin',
    updated_by: 'Admin',
    ...overrides
  }
}

describe('blog store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(blogApi.listBlogCategories).mockResolvedValue(page([]))
    vi.mocked(blogApi.listTagCounts).mockResolvedValue(page([]))
    vi.mocked(blogApi.listMostViewed).mockResolvedValue(page([]))
  })

  it('loads the post list with the category/tag filter and page size', async () => {
    const store = useBlogStore()
    vi.mocked(blogApi.listPosts).mockResolvedValue(page([postRow(), postRow({ id: 2, slug: 'second' })]))

    await store.loadPosts({ categorySlug: 'guides', tagSlug: 'care', page: 2 })

    expect(blogApi.listPosts).toHaveBeenCalledWith({
      page: 2,
      page_size: BLOG_PAGE_SIZE,
      category_slug: 'guides',
      tag_slug: 'care'
    })
    expect(store.posts).toHaveLength(2)
    expect(store.total).toBe(2)
    expect(store.filter).toEqual({ categorySlug: 'guides', tagSlug: 'care' })
    expect(store.error).toBeNull()
  })

  it('surfaces API failures as an inline error and clears the rows', async () => {
    const store = useBlogStore()
    vi.mocked(blogApi.listPosts).mockRejectedValue(apiError('boom'))

    await store.loadPosts()

    expect(store.posts).toHaveLength(0)
    expect(store.error).toBe('boom')
  })

  it('maps a 404 on the detail to the not-found state, other errors to an inline error', async () => {
    const store = useBlogStore()
    vi.mocked(blogApi.listPostTags).mockResolvedValue([])
    vi.mocked(blogApi.getPost).mockRejectedValue(apiError('nope', undefined, 404))

    await store.loadPost('missing')
    expect(store.notFound).toBe(true)
    expect(store.detailError).toBeNull()

    vi.mocked(blogApi.getPost).mockRejectedValue(apiError('offline', undefined, 500))
    await store.loadPost('hello')
    expect(store.notFound).toBe(false)
    expect(store.detailError).toBe('offline')
  })

  it('loads the detail with its tags', async () => {
    const store = useBlogStore()
    vi.mocked(blogApi.getPost).mockResolvedValue(postDetail())
    vi.mocked(blogApi.listPostTags).mockResolvedValue([{ id: 9, name: 'Care', slug: 'care' }])

    await store.loadPost('hello')

    expect(store.post?.slug).toBe('hello')
    expect(store.postTags).toEqual([{ id: 9, name: 'Care', slug: 'care' }])
    expect(store.notFound).toBe(false)
  })

  it('tolerates a failing tag read on the detail', async () => {
    const store = useBlogStore()
    vi.mocked(blogApi.getPost).mockResolvedValue(postDetail())
    vi.mocked(blogApi.listPostTags).mockRejectedValue(apiError('tags down'))

    await store.loadPost('hello')

    expect(store.post).not.toBeNull()
    expect(store.postTags).toEqual([])
    expect(store.detailError).toBeNull()
  })

  it('loads the sidebar listings together', async () => {
    const store = useBlogStore()
    vi.mocked(blogApi.listPosts).mockResolvedValue(page([postRow()]))
    vi.mocked(blogApi.listBlogCategories).mockResolvedValue(
      page([{ id: 1, name: 'Guides', slug: 'guides', blog_post_count: 2 }])
    )
    vi.mocked(blogApi.listTagCounts).mockResolvedValue(
      page([{ id: 2, name: 'Care', slug: 'care', blog_post_count: 1 }])
    )
    vi.mocked(blogApi.listMostViewed).mockResolvedValue(
      page([{ id: 1, slug: 'hello', name: 'Hello', view_count: 7 }])
    )

    await store.loadSidebar()

    expect(store.categories).toHaveLength(1)
    expect(store.tags).toHaveLength(1)
    expect(store.recent).toHaveLength(1)
    expect(store.mostViewed).toHaveLength(1)
    expect(store.sidebarLoading).toBe(false)
  })
})

describe('blog store related posts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(blogApi.listBlogCategories).mockResolvedValue(page([]))
    vi.mocked(blogApi.listTagCounts).mockResolvedValue(page([]))
    vi.mocked(blogApi.listMostViewed).mockResolvedValue(page([]))
  })

  it('unions posts sharing a category or a tag, excluding the post itself and duplicates', async () => {
    const store = useBlogStore()
    store.post = postDetail({
      id: 1,
      categories: [{ id: 5, name: 'Guides', slug: 'guides' }]
    })
    store.postTags = [{ id: 9, name: 'Care', slug: 'care' }]

    vi.mocked(blogApi.listPosts).mockImplementation(async (params = {}) => {
      if (params.category_slug === 'guides') {
        return page([postRow(), postRow({ id: 2, slug: 'second' })])
      }
      if (params.tag_slug === 'care') {
        return page([postRow({ id: 3, slug: 'third' }), postRow({ id: 2, slug: 'second' })])
      }
      return page([])
    })

    await store.loadRelated()

    expect(blogApi.listPosts).toHaveBeenCalledWith({ page_size: BLOG_RELATED_SIZE + 1, category_slug: 'guides' })
    expect(blogApi.listPosts).toHaveBeenCalledWith({ page_size: BLOG_RELATED_SIZE + 1, tag_slug: 'care' })
    // The current post (id 1) and the duplicate id 2 are dropped.
    expect(store.related.map(row => row.slug)).toEqual(['second', 'third'])
    expect(store.relatedLoading).toBe(false)
  })

  it('falls back to the most recent posts when no category or tag matches', async () => {
    const store = useBlogStore()
    store.post = postDetail({ id: 1 })

    vi.mocked(blogApi.listPosts).mockResolvedValue(
      page([
        postRow(),
        postRow({ id: 2, slug: 'a' }),
        postRow({ id: 3, slug: 'b' }),
        postRow({ id: 4, slug: 'c' })
      ])
    )

    await store.loadRelated()

    expect(blogApi.listPosts).toHaveBeenCalledTimes(1)
    expect(blogApi.listPosts).toHaveBeenCalledWith({ page_size: BLOG_RELATED_SIZE + 1, page: 1 })
    // Capped at BLOG_RELATED_SIZE and the current post is never shown.
    expect(store.related.map(row => row.slug)).toEqual(['a', 'b', 'c'])
  })

  it('tolerates failing probes and keeps what resolved', async () => {
    const store = useBlogStore()
    store.post = postDetail({
      id: 1,
      categories: [{ id: 5, name: 'Guides', slug: 'guides' }]
    })
    store.postTags = [{ id: 9, name: 'Care', slug: 'care' }]

    vi.mocked(blogApi.listPosts).mockImplementation(async (params = {}) => {
      if (params.category_slug) throw apiError('probe down')
      return page([postRow({ id: 7, slug: 'tagged' })])
    })

    await store.loadRelated()

    expect(store.related.map(row => row.slug)).toEqual(['tagged'])
  })

  it('falls back to recent posts when every probe fails and stays empty when that fails too', async () => {
    const store = useBlogStore()
    store.post = postDetail({
      id: 1,
      categories: [{ id: 5, name: 'Guides', slug: 'guides' }]
    })

    vi.mocked(blogApi.listPosts).mockRejectedValue(apiError('offline'))
    await store.loadRelated()
    expect(store.related).toEqual([])
    expect(store.relatedLoading).toBe(false)

    // The category probe fails, the recent fallback answers.
    vi.mocked(blogApi.listPosts).mockImplementation(async (params = {}) => {
      if (params.category_slug) throw apiError('probe down')
      return page([postRow({ id: 8, slug: 'recent' })])
    })
    await store.loadRelated()
    expect(store.related.map(row => row.slug)).toEqual(['recent'])
  })

  it('does nothing when no detail is loaded', async () => {
    const store = useBlogStore()

    await store.loadRelated()

    expect(blogApi.listPosts).not.toHaveBeenCalled()
    expect(store.related).toEqual([])
    expect(store.relatedLoading).toBe(false)
  })

  it('clears the related row with the detail', async () => {
    const store = useBlogStore()
    store.post = postDetail({ id: 1 })
    store.related = [postRow({ id: 2, slug: 'second' })]

    store.resetDetail()

    expect(store.related).toEqual([])
  })
})
