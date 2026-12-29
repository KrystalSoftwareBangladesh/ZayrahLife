import { defineStore } from 'pinia'
import { ref } from 'vue'
import { cmsApi, cmsNavigationApi } from '@/api/cms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  CmsNavigationItemReorderRequest,
  CmsNavigationItemRequest,
  CmsNavigationItemUpdateRequest,
  CmsNavigationMenu,
  CmsNavigationMenuDetail,
  CmsNavigationMenuRequest,
  CmsPageSummary
} from '@/api/types'
import type { CmsActionResult } from './cmsPageStore'

/** Items are stored flat (`parent` links); the workspace groups them per parent. */
export function siblingGroups(items: CmsNavigationMenuDetail['items']): Map<string, CmsNavigationMenuDetail['items']> {
  const groups = new Map<string, CmsNavigationMenuDetail['items']>()
  const sorted = [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id)
  sorted.forEach(item => {
    const key = item.parent == null ? 'root' : String(item.parent)
    const group = groups.get(key) ?? []
    group.push(item)
    groups.set(key, group)
  })
  return groups
}

export const useAdminCmsNavigationStore = defineStore('adminCmsNavigation', () => {
  const menus = ref<CmsNavigationMenu[]>([])
  const detail = ref<CmsNavigationMenuDetail | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({ count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false })
  /** PAGE-link picker options (staff list when readable, public list otherwise). */
  const pageOptions = ref<CmsPageSummary[]>([])

  async function fetchMenus(params: { page?: number } = {}): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const response = await cmsNavigationApi.listMenus({
        page: params.page || pagination.value.page,
        page_size: pagination.value.pageSize
      })
      menus.value = response.results ?? []
      pagination.value = {
        count: response.count ?? menus.value.length,
        page: params.page || pagination.value.page,
        pageSize: pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch menus')
      menus.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchMenuDetail(id: number): Promise<CmsNavigationMenuDetail | null> {
    error.value = null
    try {
      detail.value = await cmsNavigationApi.getMenu(id)
      return detail.value
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load the menu')
      return null
    }
  }

  async function createMenu(data: CmsNavigationMenuRequest): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsNavigationApi.createMenu(data)
      await fetchMenus({ page: 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the menu')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateMenu(id: number, data: CmsNavigationMenuRequest): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsNavigationApi.updateMenu(id, data)
      await fetchMenus({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the menu')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function removeMenu(id: number): Promise<CmsActionResult> {
    error.value = null
    try {
      await cmsNavigationApi.removeMenu(id)
      if (detail.value?.id === id) detail.value = null
      await fetchMenus({ page: pagination.value.page })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the menu')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Runs one item mutation and refreshes the menu detail (the items' read source). */
  async function runItemOp(op: () => Promise<unknown>, menuId: number, failure: string): Promise<CmsActionResult> {
    error.value = null
    try {
      await op()
      await fetchMenuDetail(menuId)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, failure)
      error.value = message
      return { success: false, error: message }
    }
  }

  const createItem = (menuId: number, data: CmsNavigationItemRequest) =>
    runItemOp(() => cmsNavigationApi.createItem(menuId, data), menuId, 'Failed to add the menu item')

  const updateItem = (menuId: number, itemId: number, data: CmsNavigationItemUpdateRequest) =>
    runItemOp(() => cmsNavigationApi.updateItem(menuId, itemId, data), menuId, 'Failed to update the menu item')

  const removeItem = (menuId: number, itemId: number) =>
    runItemOp(() => cmsNavigationApi.removeItem(menuId, itemId), menuId, 'Failed to delete the menu item')

  /** New order of one sibling group (`parent` + ordered item ids). */
  const reorderItems = (menuId: number, data: CmsNavigationItemReorderRequest) =>
    runItemOp(() => cmsNavigationApi.reorderItems(menuId, data), menuId, 'Failed to reorder the menu items')

  async function loadPageOptions(): Promise<void> {
    try {
      pageOptions.value = await cmsApi.listPages()
    } catch {
      pageOptions.value = []
    }
  }

  return {
    menus,
    detail,
    loading,
    error,
    pagination,
    pageOptions,
    fetchMenus,
    fetchMenuDetail,
    createMenu,
    updateMenu,
    removeMenu,
    createItem,
    updateItem,
    removeItem,
    reorderItems,
    loadPageOptions
  }
})
