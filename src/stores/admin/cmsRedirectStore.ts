import { defineStore } from 'pinia'
import { ref } from 'vue'
import { cmsRedirectsApi } from '@/api/cms'
import { formatApiError } from '@/utils/apiErrors'
import type { CmsRedirect } from '@/api/types'

/** Read-only: the CMS redirect API exposes no create/update/delete route. */
export const useAdminCmsRedirectStore = defineStore('adminCmsRedirects', () => {
  const redirects = ref<CmsRedirect[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({ count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false })

  async function fetchRedirects(params: { page?: number } = {}): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await cmsRedirectsApi.list({
        page: params.page || pagination.value.page,
        page_size: pagination.value.pageSize
      })
      redirects.value = response.results ?? []
      pagination.value = {
        count: response.count ?? redirects.value.length,
        page: params.page || pagination.value.page,
        pageSize: pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch redirects')
      redirects.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchRedirects({ page })
  }

  return { redirects, loading, error, pagination, fetchRedirects, setPage }
})
