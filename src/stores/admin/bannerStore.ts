import { defineStore } from 'pinia'
import { ref } from 'vue'
import { bannersApi, placementsApi } from '@/api/banners'
import { formatApiError } from '@/utils/apiErrors'
import type {
  Banner,
  BannerCreateRequest,
  BannerListParams,
  BannerPlacement,
  BannerPlacementRequest,
  BannerReorderItem,
  BannerStorefront,
  BannerUpdateRequest
} from '@/api/types'

export interface BannerActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** Rows per banner list page (the banner list filters server-side). */
const LIST_PAGE_SIZE = 20

/**
 * Banners & placements admin (issue #174): banner CRUD (multipart
 * image/mobile_image), reorder per placement (`POST /banners/reorder/`),
 * placements CRUD and the available-banners view the campaign picker
 * links from. All state for `/admin/banners`.
 */
export const useBannerStore = defineStore('banners', () => {
  const banners = ref<Banner[]>([])
  const placements = ref<BannerPlacement[]>([])
  const available = ref<BannerStorefront[]>([])

  const pagination = ref({ page: 1, pageSize: LIST_PAGE_SIZE, count: 0 })
  const lastFilters = ref<BannerListParams>({})

  const loading = ref(false)
  const placementsLoading = ref(false)
  const availableLoading = ref(false)
  const error = ref<string | null>(null)

  function placementName(id: number): string {
    return placements.value.find(placement => placement.id === id)?.name ?? `Placement #${id}`
  }

  async function fetchBanners(params: BannerListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    lastFilters.value = params
    try {
      const response = await bannersApi.list({ page_size: LIST_PAGE_SIZE, ...params })
      banners.value = response.results ?? []
      pagination.value = {
        page: params.page || 1,
        pageSize: LIST_PAGE_SIZE,
        count: response.count ?? banners.value.length
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the banners')
      banners.value = []
    } finally {
      loading.value = false
    }
  }

  async function setPage(page: number): Promise<void> {
    await fetchBanners({ ...lastFilters.value, page })
  }

  /** Every banner of one placement (reorder modal), without touching list state. */
  async function fetchPlacementBanners(placementId: number): Promise<Banner[]> {
    try {
      const response = await bannersApi.list({ placement: placementId, page_size: 100 })
      return [...(response.results ?? [])].sort((a, b) => a.display_order - b.display_order)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the placement banners')
      return []
    }
  }

  async function fetchPlacements(): Promise<void> {
    placementsLoading.value = true
    try {
      const response = await placementsApi.list({ page_size: 100 })
      placements.value = (response.results ?? []).sort((a, b) => a.name.localeCompare(b.name))
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the placements')
      placements.value = []
    } finally {
      placementsLoading.value = false
    }
  }

  /** Banners not yet linked to a campaign — the picker's offer list. */
  async function fetchAvailable(): Promise<void> {
    availableLoading.value = true
    try {
      available.value = await bannersApi.available()
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch the available banners')
      available.value = []
    } finally {
      availableLoading.value = false
    }
  }

  async function saveBanner(
    id: number | null,
    data: BannerCreateRequest | BannerUpdateRequest
  ): Promise<BannerActionResult<Banner>> {
    try {
      const result = id === null
        ? await bannersApi.create(data as BannerCreateRequest)
        : await bannersApi.update(id, data)
      await fetchBanners(lastFilters.value)
      return { success: true, result }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to save the banner') }
    }
  }

  async function removeBanner(id: number): Promise<BannerActionResult<void>> {
    try {
      await bannersApi.remove(id)
      await fetchBanners(lastFilters.value)
      return { success: true }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to delete the banner') }
    }
  }

  async function savePlacement(
    id: number | null,
    data: BannerPlacementRequest
  ): Promise<BannerActionResult<BannerPlacement>> {
    try {
      const result = id === null
        ? await placementsApi.create(data)
        : await placementsApi.update(id, data)
      await fetchPlacements()
      return { success: true, result }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to save the placement') }
    }
  }

  async function removePlacement(id: number): Promise<BannerActionResult<void>> {
    try {
      await placementsApi.remove(id)
      await fetchPlacements()
      return { success: true }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to delete the placement') }
    }
  }

  /**
   * New `display_order` values for one placement's banners
   * (`POST /banners/reorder/`). `items` carries every banner of the
   * placement with its final 1-based position, in order.
   */
  async function reorder(
    placementId: number,
    items: BannerReorderItem[]
  ): Promise<BannerActionResult<void>> {
    try {
      await bannersApi.reorder({ placement: placementId, banners: items })
      await fetchBanners(lastFilters.value)
      return { success: true }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to save the banner order') }
    }
  }

  return {
    banners,
    placements,
    available,
    pagination,
    loading,
    placementsLoading,
    availableLoading,
    error,
    placementName,
    fetchBanners,
    setPage,
    fetchPlacementBanners,
    fetchPlacements,
    fetchAvailable,
    saveBanner,
    removeBanner,
    savePlacement,
    removePlacement,
    reorder
  }
})

export default useBannerStore
