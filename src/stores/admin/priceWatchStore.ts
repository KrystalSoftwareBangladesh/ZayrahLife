import { defineStore } from 'pinia'
import { ref } from 'vue'
import { competitorsApi, productLinksApi } from '@/api/priceWatch'
import { productsApi } from '@/api/products'
import { formatApiError } from '@/utils/apiErrors'
import type {
  PriceWatchCompetitor,
  PriceWatchCompetitorInput,
  PriceWatchCompetitorListParams,
  PriceWatchLinkListParams,
  PriceWatchProductLink,
  PriceWatchProductLinkInput,
  PriceWatchRefreshResult,
  ProductList
} from '@/api/types'

export interface PriceWatchListState {
  count: number
  page: number
  pageSize: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface PickerOption {
  value: number
  label: string
}

function emptyListState(): PriceWatchListState {
  return { count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false }
}

export type ActionResult = { success: true } | { success: false; error: string }

/**
 * Competitor price watch state (`/admin/price-watch`): competitors
 * CRUD, product links CRUD and the pickers the link form and the
 * comparison tab share.
 */
export const useAdminPriceWatchStore = defineStore('adminPriceWatch', () => {
  // ── Competitors ───────────────────────────────────────────────
  const competitors = ref<PriceWatchCompetitor[]>([])
  const competitorsLoading = ref(false)
  const competitorsError = ref<string | null>(null)
  const competitorsPagination = ref<PriceWatchListState>(emptyListState())
  const competitorFilters = ref<PriceWatchCompetitorListParams>({})

  async function fetchCompetitors(params: PriceWatchCompetitorListParams = {}): Promise<void> {
    competitorsLoading.value = true
    competitorsError.value = null
    competitorFilters.value = { ...competitorFilters.value, ...params }

    try {
      const merged = competitorFilters.value
      const response = await competitorsApi.list({
        ...merged,
        page: merged.page || competitorsPagination.value.page,
        page_size: merged.page_size || competitorsPagination.value.pageSize
      })
      competitors.value = response.results ?? []
      competitorsPagination.value = {
        count: response.count ?? competitors.value.length,
        page: merged.page || competitorsPagination.value.page,
        pageSize: merged.page_size || competitorsPagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      competitorsError.value = formatApiError(err, 'Failed to fetch competitors')
      competitors.value = []
    } finally {
      competitorsLoading.value = false
    }
  }

  function setCompetitorPage(page: number): void {
    void fetchCompetitors({ page })
  }

  /** Creates or updates a competitor; returns the formatted API error. */
  async function saveCompetitor(
    data: PriceWatchCompetitorInput,
    id?: number
  ): Promise<ActionResult> {
    competitorsError.value = null
    try {
      if (id) {
        await competitorsApi.update(id, data)
      } else {
        await competitorsApi.create(data)
      }
      await fetchCompetitors({ page: id ? competitorsPagination.value.page : 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the competitor')
      competitorsError.value = message
      return { success: false, error: message }
    }
  }

  async function deleteCompetitor(id: number): Promise<ActionResult> {
    competitorsError.value = null
    try {
      await competitorsApi.remove(id)
      await fetchCompetitors({ page: competitorsPagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the competitor')
      competitorsError.value = message
      return { success: false, error: message }
    }
  }

  // ── Product links ─────────────────────────────────────────────
  const links = ref<PriceWatchProductLink[]>([])
  const linksLoading = ref(false)
  const linksError = ref<string | null>(null)
  const linksPagination = ref<PriceWatchListState>(emptyListState())
  const linkFilters = ref<PriceWatchLinkListParams>({})
  /** Id of the link whose refresh is currently queued. */
  const refreshingLinkId = ref<number | null>(null)

  async function fetchLinks(params: PriceWatchLinkListParams = {}): Promise<void> {
    linksLoading.value = true
    linksError.value = null
    linkFilters.value = { ...linkFilters.value, ...params }

    try {
      const merged = linkFilters.value
      const response = await productLinksApi.list({
        ...merged,
        page: merged.page || linksPagination.value.page,
        page_size: merged.page_size || linksPagination.value.pageSize
      })
      links.value = response.results ?? []
      linksPagination.value = {
        count: response.count ?? links.value.length,
        page: merged.page || linksPagination.value.page,
        pageSize: merged.page_size || linksPagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      linksError.value = formatApiError(err, 'Failed to fetch product links')
      links.value = []
    } finally {
      linksLoading.value = false
    }
  }

  function setLinkPage(page: number): void {
    void fetchLinks({ page })
  }

  /** Records the URL only — the backend fetches no price on save. */
  async function saveLink(data: PriceWatchProductLinkInput, id?: number): Promise<ActionResult> {
    linksError.value = null
    try {
      if (id) {
        await productLinksApi.update(id, data)
      } else {
        await productLinksApi.create(data)
      }
      await fetchLinks({ page: id ? linksPagination.value.page : 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the product link')
      linksError.value = message
      return { success: false, error: message }
    }
  }

  async function deleteLink(id: number): Promise<ActionResult> {
    linksError.value = null
    try {
      await productLinksApi.remove(id)
      await fetchLinks({ page: linksPagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the product link')
      linksError.value = message
      return { success: false, error: message }
    }
  }

  /**
   * Queues a background re-fetch (`202`); the price arrives later via
   * the link's snapshot history.
   */
  async function refreshLink(id: number): Promise<{ success: boolean; error?: string; result?: PriceWatchRefreshResult }> {
    linksError.value = null
    refreshingLinkId.value = id
    try {
      const result = await productLinksApi.refresh(id)
      return { success: true, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to queue the price refresh')
      linksError.value = message
      return { success: false, error: message }
    } finally {
      refreshingLinkId.value = null
    }
  }

  // ── Pickers (link form + comparison tab) ──────────────────────
  const productOptions = ref<PickerOption[]>([])
  const productOptionsLoading = ref(false)

  async function fetchProductOptions(search?: string): Promise<void> {
    productOptionsLoading.value = true
    try {
      const result: PickerOption[] = []
      let page = 1
      let hasNext = true
      while (hasNext && page <= 20) {
        const response = await productsApi.list({ page, page_size: 100, ...(search ? { search } : {}) })
        result.push(...response.results.map((product: ProductList) => ({ value: product.id, label: product.name })))
        hasNext = !!response.next
        page += 1
      }
      productOptions.value = result
    } catch {
      productOptions.value = []
    } finally {
      productOptionsLoading.value = false
    }
  }

  /** Active competitors, as picker options for the link form. */
  const competitorOptions = ref<PickerOption[]>([])

  async function fetchCompetitorOptions(): Promise<void> {
    try {
      const result: PickerOption[] = []
      let page = 1
      let hasNext = true
      while (hasNext && page <= 20) {
        const response = await competitorsApi.list({ page, page_size: 100, is_active: true })
        result.push(...response.results.map(competitor => ({ value: competitor.id, label: competitor.name })))
        hasNext = !!response.next
        page += 1
      }
      competitorOptions.value = result
    } catch {
      competitorOptions.value = []
    }
  }

  return {
    competitors,
    competitorsLoading,
    competitorsError,
    competitorsPagination,
    fetchCompetitors,
    setCompetitorPage,
    saveCompetitor,
    deleteCompetitor,
    links,
    linksLoading,
    linksError,
    linksPagination,
    refreshingLinkId,
    fetchLinks,
    setLinkPage,
    saveLink,
    deleteLink,
    refreshLink,
    productOptions,
    productOptionsLoading,
    fetchProductOptions,
    competitorOptions,
    fetchCompetitorOptions
  }
})
