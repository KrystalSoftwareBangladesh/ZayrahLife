import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { blogApi } from '@/api/blog'
import { formatApiError } from '@/utils/apiErrors'
import type { BlogTagListItem, BlogTagListParams, BlogTagWriteRequest } from '@/api/types'

export const useAdminBlogTagStore = defineStore('adminBlogTags', () => {
  const tags = ref<BlogTagListItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const message = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<BlogTagListParams>({})

  const totalTags = computed(() => pagination.value.count)

  async function fetchTags(params: BlogTagListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await blogApi.listTags({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      tags.value = response.results ?? []
      pagination.value = {
        count: response.count ?? tags.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch tags')
      tags.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchTags({ page })
  }

  async function refresh(): Promise<void> {
    await fetchTags({ page: pagination.value.page })
  }

  async function createTag(data: BlogTagWriteRequest): Promise<{ success: boolean; error?: string }> {
    error.value = null
    message.value = null
    try {
      await blogApi.createTag(data)
      await fetchTags({ page: 1 })
      return { success: true }
    } catch (err) {
      const apiMessage = formatApiError(err, 'Failed to create the tag')
      error.value = apiMessage
      return { success: false, error: apiMessage }
    }
  }

  async function updateTag(
    id: number,
    data: BlogTagWriteRequest
  ): Promise<{ success: boolean; error?: string }> {
    error.value = null
    message.value = null
    try {
      await blogApi.updateTag(id, data)
      await refresh()
      return { success: true }
    } catch (err) {
      const apiMessage = formatApiError(err, 'Failed to update the tag')
      error.value = apiMessage
      return { success: false, error: apiMessage }
    }
  }

  async function deleteTag(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    message.value = null
    try {
      await blogApi.deleteTag(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const apiMessage = formatApiError(err, 'Failed to delete the tag')
      error.value = apiMessage
      return { success: false, error: apiMessage }
    }
  }

  /**
   * Rewrites one migrated tag name so it satisfies today's name rule;
   * a no-op when the name already passes (the backend answers 200).
   */
  async function fixTagName(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    message.value = null
    try {
      const fixed = await blogApi.fixTagName(id)
      message.value = `Renamed "${fixed.name}" — the slug is unchanged.`
      await refresh()
      return { success: true }
    } catch (err) {
      const apiMessage = formatApiError(err, 'Failed to fix the tag name')
      error.value = apiMessage
      return { success: false, error: apiMessage }
    }
  }

  /** Bulk run over every tag whose name fails today's rule. */
  async function fixTagNames(): Promise<{ success: boolean; error?: string }> {
    error.value = null
    message.value = null
    try {
      const result = await blogApi.fixTagNames()
      const parts = [`${result.fixed.length} name${result.fixed.length === 1 ? '' : 's'} fixed`]
      if (result.skipped.length > 0) parts.push(`${result.skipped.length} skipped`)
      message.value = `${parts.join(', ')}.`
      await refresh()
      return { success: true }
    } catch (err) {
      const apiMessage = formatApiError(err, 'Failed to fix the tag names')
      error.value = apiMessage
      return { success: false, error: apiMessage }
    }
  }

  return {
    tags,
    loading,
    error,
    message,
    pagination,
    totalTags,
    fetchTags,
    setPage,
    refresh,
    createTag,
    updateTag,
    deleteTag,
    fixTagName,
    fixTagNames
  }
})
