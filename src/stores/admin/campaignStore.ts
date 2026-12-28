import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { campaignsApi } from '@/api/campaigns'
import { brandsApi, productsApi } from '@/api/products'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ApiError,
  CampaignConflict,
  CampaignCreateRequest,
  CampaignDetail,
  CampaignList,
  CampaignListParams,
  CampaignPhase,
  CampaignPreviewResult,
  CampaignPublishResult,
  CampaignSkippedProduct,
  CampaignUpdateRequest,
  CampaignUpdateResult
} from '@/api/types'

export interface SelectOption {
  value: string
  label: string
}

/** The shape a result modal shows (preview, publish/refresh, or `left_out` after a save). */
export interface CampaignResultSummary {
  matched: number | null
  discounted: number
  skipped: CampaignSkippedProduct[]
  datesChecked: boolean | null
}

export const CAMPAIGN_PHASES: Array<{ value: CampaignPhase; label: string }> = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'LIVE', label: 'Live' },
  { value: 'ENDED', label: 'Ended' },
  { value: 'CANCELLED', label: 'Cancelled' }
]

/** A refused date change lists the clashing products in `errors.conflicts` (400). */
export function conflictsFromError(err: unknown): CampaignConflict[] {
  const data = (err as ApiError)?.data as
  | { errors?: { conflicts?: CampaignConflict[] }; conflicts?: CampaignConflict[] }
  | undefined
  return data?.errors?.conflicts ?? data?.conflicts ?? []
}

interface CampaignActionResult<T> {
  success: boolean
  error?: string
  conflicts?: CampaignConflict[]
  result?: T
}

export const useAdminCampaignStore = defineStore('adminCampaigns', () => {
  const campaigns = ref<CampaignList[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<CampaignListParams>({})

  /** Selection pickers for the campaign form. */
  const productOptions = ref<SelectOption[]>([])
  const brandOptions = ref<SelectOption[]>([])

  const totalCampaigns = computed(() => pagination.value.count)

  async function fetchCampaigns(params: CampaignListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await campaignsApi.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      campaigns.value = response.results ?? []
      pagination.value = {
        count: response.count ?? campaigns.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch campaigns')
      campaigns.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchCampaigns({ page })
  }

  async function fetchCampaignDetail(id: number): Promise<CampaignDetail | null> {
    error.value = null
    try {
      return await campaignsApi.getById(id)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load the campaign')
      return null
    }
  }

  async function loadProductOptions(search = ''): Promise<void> {
    try {
      const response = await productsApi.list({ search: search.trim() || undefined, page_size: 100 })
      productOptions.value = (response.results ?? []).map(product => ({
        value: String(product.id),
        label: product.name
      }))
    } catch {
      productOptions.value = []
    }
  }

  async function loadBrandOptions(): Promise<void> {
    try {
      const response = await brandsApi.list({ page_size: 100 })
      brandOptions.value = (response.results ?? [])
        .filter(brand => brand.id !== undefined)
        .map(brand => ({ value: String(brand.id), label: brand.name || `#${brand.id}` }))
    } catch {
      brandOptions.value = []
    }
  }

  async function createCampaign(data: CampaignCreateRequest): Promise<CampaignActionResult<CampaignDetail>> {
    error.value = null
    try {
      const campaign = await campaignsApi.create(data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the campaign')
      error.value = message
      return { success: false, error: message, conflicts: conflictsFromError(err) }
    }
  }

  /** `left_out` (products kept out by another campaign) comes back on success. */
  async function updateCampaign(id: number, data: CampaignUpdateRequest): Promise<CampaignActionResult<CampaignUpdateResult>> {
    error.value = null
    try {
      const result = await campaignsApi.update(id, data)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the campaign')
      error.value = message
      return { success: false, error: message, conflicts: conflictsFromError(err) }
    }
  }

  async function previewCampaign(id: number): Promise<CampaignActionResult<CampaignPreviewResult>> {
    error.value = null
    try {
      return { success: true, result: await campaignsApi.preview(id) }
    } catch (err) {
      const message = formatApiError(err, 'Failed to preview the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function publishCampaign(id: number, options: { start_now?: boolean } = {}): Promise<CampaignActionResult<CampaignPublishResult>> {
    error.value = null
    try {
      const result = await campaignsApi.publish(id, options)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to publish the campaign')
      error.value = message
      return { success: false, error: message, conflicts: conflictsFromError(err) }
    }
  }

  async function refreshProducts(id: number): Promise<CampaignActionResult<CampaignPublishResult>> {
    error.value = null
    try {
      const result = await campaignsApi.refreshProducts(id)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to refresh the campaign products')
      error.value = message
      return { success: false, error: message, conflicts: conflictsFromError(err) }
    }
  }

  async function cancelCampaign(id: number): Promise<CampaignActionResult<CampaignDetail>> {
    error.value = null
    try {
      const campaign = await campaignsApi.cancel(id)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to cancel the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function cloneCampaign(id: number): Promise<CampaignActionResult<CampaignDetail>> {
    error.value = null
    try {
      const campaign = await campaignsApi.clone(id)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true, result: campaign }
    } catch (err) {
      const message = formatApiError(err, 'Failed to clone the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Deletes a draft; the backend refuses a published campaign (it is cancelled instead). */
  async function removeCampaign(id: number): Promise<CampaignActionResult<void>> {
    error.value = null
    try {
      await campaignsApi.remove(id)
      await fetchCampaigns({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the campaign')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    campaigns,
    loading,
    error,
    pagination,
    totalCampaigns,
    productOptions,
    brandOptions,
    fetchCampaigns,
    setPage,
    fetchCampaignDetail,
    loadProductOptions,
    loadBrandOptions,
    createCampaign,
    updateCampaign,
    previewCampaign,
    publishCampaign,
    refreshProducts,
    cancelCampaign,
    cloneCampaign,
    removeCampaign
  }
})
