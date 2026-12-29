import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { blogApi } from '@/api/blog'
import { formatApiError } from '@/utils/apiErrors'
import type {
  BlogPostDetail,
  BlogPostListItem,
  BlogPostListParams,
  BlogPostWriteRequest
} from '@/api/types'

export const useAdminBlogStore = defineStore('adminBlog', () => {
  const posts = ref<BlogPostListItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<BlogPostListParams>({})

  /** Full detail behind the edit form (the list rows carry no content). */
  const post = ref<BlogPostDetail | null>(null)
  const loadingPost = ref(false)

  const totalPosts = computed(() => pagination.value.count)

  async function fetchPosts(params: BlogPostListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await blogApi.listPosts({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      posts.value = response.results ?? []
      pagination.value = {
        count: response.count ?? posts.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch posts')
      posts.value = []
    } finally {
      loading.value = false
    }
  }

  /** Loads one post's detail (content, SEO, view count) by id or slug. */
  async function fetchPost(idOrSlug: number | string): Promise<{ success: boolean; error?: string }> {
    loadingPost.value = true
    error.value = null
    post.value = null
    try {
      post.value = await blogApi.getPost(idOrSlug)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to load the post')
      error.value = message
      return { success: false, error: message }
    } finally {
      loadingPost.value = false
    }
  }

  function setPage(page: number): void {
    void fetchPosts({ page })
  }

  async function refresh(): Promise<void> {
    await fetchPosts({ page: pagination.value.page })
  }

  /** A new post is always a draft; the table refetches so it appears at once. */
  async function createPost(data: BlogPostWriteRequest): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await blogApi.createPost(data)
      await fetchPosts({ page: 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the post')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Edits never move the post between draft and published. */
  async function updatePost(
    id: number,
    data: BlogPostWriteRequest
  ): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await blogApi.updatePost(id, data)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the post')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function publishPost(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await blogApi.publishPost(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to publish the post')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function unpublishPost(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await blogApi.unpublishPost(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to unpublish the post')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function deletePost(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await blogApi.deletePost(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the post')
      error.value = message
      return { success: false, error: message }
    }
  }

  /**
   * Applies one category-assignment edit through the dedicated endpoints:
   * `addIds` are assigned first, then `removeIds` are detached.
   */
  async function setPostCategories(
    id: number,
    addIds: number[],
    removeIds: number[]
  ): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      if (addIds.length > 0) await blogApi.addPostCategories(id, { category_ids: addIds })
      for (const categoryId of removeIds) {
        await blogApi.removePostCategory(id, categoryId)
      }
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the post categories')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    posts,
    loading,
    error,
    pagination,
    totalPosts,
    post,
    loadingPost,
    fetchPosts,
    fetchPost,
    setPage,
    refresh,
    createPost,
    updatePost,
    publishPost,
    unpublishPost,
    deletePost,
    setPostCategories
  }
})
