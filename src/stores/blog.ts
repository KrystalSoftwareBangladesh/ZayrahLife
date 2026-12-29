import { defineStore } from 'pinia'
import { ref } from 'vue'
import { blogApi } from '@/api/blog'
import { formatApiError } from '@/utils/apiErrors'
import type {
  BlogCategoryCount,
  BlogMostViewedPost,
  BlogPostDetail,
  BlogPostListItem,
  BlogPostListParams,
  BlogTagCount,
  BlogTagRef
} from '@/api/types'

/** Rows per page on `/blog`. */
export const BLOG_PAGE_SIZE = 9
/** Sidebar "Recent" / "Most viewed" rows. */
export const BLOG_SIDEBAR_SIZE = 5
/** Related-post cards under the detail article. */
export const BLOG_RELATED_SIZE = 3
/**
 * How many category/tag listings one `loadRelated` run probes (categories
 * first, then tags) before falling back to the recent posts.
 */
const RELATED_PROBE_LIMIT = 4

export interface BlogListFilter {
  /** Category slug from `?category=`; `null` when unfiltered. */
  categorySlug: string | null
  /** Tag slug from `?tag=`; `null` when unfiltered. */
  tagSlug: string | null
}

function emptyFilter(): BlogListFilter {
  return { categorySlug: null, tagSlug: null }
}

/**
 * Storefront blog state: the `/blog` list (category/tag filtered, paged),
 * the post detail with its tags and related posts, and the sidebar listings.
 */
export const useBlogStore = defineStore('blog', () => {
  // ── Post list ─────────────────────────────────────────────────

  const posts = ref<BlogPostListItem[]>([])
  const total = ref(0)
  const totalPages = ref(0)
  const page = ref(1)
  const filter = ref<BlogListFilter>(emptyFilter())
  const loading = ref(false)
  const error = ref<string | null>(null)

  // ── Sidebar listings ──────────────────────────────────────────

  const categories = ref<BlogCategoryCount[]>([])
  const tags = ref<BlogTagCount[]>([])
  const recent = ref<BlogPostListItem[]>([])
  const mostViewed = ref<BlogMostViewedPost[]>([])
  const sidebarLoading = ref(false)

  // ── Post detail ───────────────────────────────────────────────

  const post = ref<BlogPostDetail | null>(null)
  const postTags = ref<BlogTagRef[]>([])
  const detailLoading = ref(false)
  const detailError = ref<string | null>(null)
  /** Unknown, unpublished or deleted slug: the page renders its not-found state. */
  const notFound = ref(false)

  // ── Related posts ─────────────────────────────────────────────

  const related = ref<BlogPostListItem[]>([])
  const relatedLoading = ref(false)

  /**
   * Loads one page of `/blog`. The filter and page come from the URL; any
   * omitted argument keeps its current value so a sidebar-only refresh does
   * not reset the pager.
   */
  async function loadPosts(overrides: Partial<BlogListFilter> & { page?: number } = {}): Promise<void> {
    loading.value = true
    error.value = null

    filter.value = {
      categorySlug: overrides.categorySlug !== undefined ? overrides.categorySlug : filter.value.categorySlug,
      tagSlug: overrides.tagSlug !== undefined ? overrides.tagSlug : filter.value.tagSlug
    }
    page.value = overrides.page ?? page.value

    const params: BlogPostListParams = {
      page: page.value,
      page_size: BLOG_PAGE_SIZE
    }
    if (filter.value.categorySlug) params.category_slug = filter.value.categorySlug
    if (filter.value.tagSlug) params.tag_slug = filter.value.tagSlug

    try {
      const response = await blogApi.listPosts(params)
      posts.value = response.results ?? []
      total.value = response.count ?? posts.value.length
      totalPages.value = response.total_pages ?? 1
    } catch (err) {
      posts.value = []
      total.value = 0
      totalPages.value = 0
      error.value = formatApiError(err, 'Failed to load the blog')
    } finally {
      loading.value = false
    }
  }

  /** Loads the category/tag counts and the recent + most-viewed listings. */
  async function loadSidebar(): Promise<void> {
    sidebarLoading.value = true
    try {
      const [categoryPage, tagPage, recentPage, mostViewedPage] = await Promise.all([
        blogApi.listBlogCategories({ page_size: 50 }),
        blogApi.listTagCounts({ page_size: 50 }),
        blogApi.listPosts({ page: 1, page_size: BLOG_SIDEBAR_SIZE }),
        blogApi.listMostViewed({ page_size: BLOG_SIDEBAR_SIZE })
      ])
      categories.value = categoryPage.results ?? []
      tags.value = tagPage.results ?? []
      recent.value = recentPage.results ?? []
      mostViewed.value = mostViewedPage.results ?? []
    } catch {
      // The sidebar is decorative: a failed listing leaves its section out.
    } finally {
      sidebarLoading.value = false
    }
  }

  /**
   * Loads one post by slug with its tags. Unknown or unpublished slugs
   * answer `404` and land in the not-found state; anything else is an
   * inline error with a retry.
   */
  async function loadPost(slug: string): Promise<void> {
    detailLoading.value = true
    detailError.value = null
    notFound.value = false
    post.value = null
    postTags.value = []

    try {
      const [detail, tagsOfPost] = await Promise.all([
        blogApi.getPost(slug),
        blogApi.listPostTags(slug).catch(() => [] as BlogTagRef[])
      ])
      post.value = detail
      postTags.value = tagsOfPost
    } catch (err) {
      const status = (err as { status?: number })?.status
      if (status === 404) {
        notFound.value = true
      } else {
        detailError.value = formatApiError(err, 'Failed to load the post')
      }
    } finally {
      detailLoading.value = false
    }
  }

  /**
   * One related-posts listing probe. A failed or unexpected response degrades
   * to "no rows from this probe" — related posts never break the detail page.
   */
  async function probeRelated(params: BlogPostListParams): Promise<BlogPostListItem[]> {
    try {
      const response = await blogApi.listPosts({ page_size: BLOG_RELATED_SIZE + 1, ...params })
      return response?.results ?? []
    } catch {
      return []
    }
  }

  /**
   * Resolves the related-posts row of the loaded detail: published posts that
   * share the post's categories or tags (bounded probes of the list endpoint,
   * every failure ignored). When nothing matches, the most recent posts fill
   * the row; the page hides the section when even that comes back empty.
   */
  async function loadRelated(): Promise<void> {
    const current = post.value
    related.value = []
    if (!current) return

    relatedLoading.value = true
    try {
      const categorySlugs = current.categories
        .map(category => category.slug)
        .slice(0, RELATED_PROBE_LIMIT)
      const tagSlugs = postTags.value
        .map(tag => tag.slug)
        .slice(0, RELATED_PROBE_LIMIT - categorySlugs.length)

      const probes: Promise<BlogPostListItem[]>[] = [
        ...categorySlugs.map(slug => probeRelated({ category_slug: slug })),
        ...tagSlugs.map(slug => probeRelated({ tag_slug: slug }))
      ]

      const merged = new Map<number, BlogPostListItem>()
      const collect = (rows: BlogPostListItem[]): void => {
        for (const row of rows) {
          if (row.id === current.id || merged.has(row.id)) continue
          merged.set(row.id, row)
          if (merged.size >= BLOG_RELATED_SIZE) return
        }
      }
      for (const group of await Promise.all(probes)) {
        collect(group)
        if (merged.size >= BLOG_RELATED_SIZE) break
      }

      if (merged.size === 0) collect(await probeRelated({ page: 1 }))

      // A newer detail load may have superseded this one.
      if (post.value?.id !== current.id) return
      related.value = [...merged.values()]
    } catch {
      related.value = []
    } finally {
      relatedLoading.value = false
    }
  }

  function resetDetail(): void {
    post.value = null
    postTags.value = []
    detailError.value = null
    notFound.value = false
    related.value = []
    relatedLoading.value = false
  }

  return {
    posts,
    total,
    totalPages,
    page,
    filter,
    loading,
    error,
    categories,
    tags,
    recent,
    mostViewed,
    sidebarLoading,
    post,
    postTags,
    detailLoading,
    detailError,
    notFound,
    related,
    relatedLoading,
    loadPosts,
    loadSidebar,
    loadPost,
    loadRelated,
    resetDetail
  }
})
