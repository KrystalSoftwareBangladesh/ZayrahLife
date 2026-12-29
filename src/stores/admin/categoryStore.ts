import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { categoriesApi } from '@/api/categories'
import type {
  ApiError,
  Category,
  CategoryBulkDeleteResponse,
  CategoryCreateRequest,
  CategoryImportKind,
  CategoryImportResult,
  CategoryListParams,
  CategoryUpdateRequest,
  FeaturedCategory
} from '@/api/types'

// ── Categories import and bulk delete (issue #146) ─────────────
// BEGIN issue#146 cluster

/** Largest batch the bulk-delete endpoint accepts per request. */
export const BULK_BATCH_SIZE = 100

/** Splits ids into the `BULK_BATCH_SIZE`-sized requests the bulk endpoints accept. */
export function chunkBulkIds(ids: number[], size = BULK_BATCH_SIZE): number[][] {
  const chunks: number[][] = []
  for (let index = 0; index < ids.length; index += size) {
    chunks.push(ids.slice(index, index + size))
  }
  return chunks
}

/**
 * Merges the per-batch bulk-delete reports into one report a human can
 * read: deleted/skipped/not-found rows are concatenated, the counts summed
 * and `dry_run` is true only when no batch wrote anything.
 */
export function mergeBulkDeleteReports(
  reports: CategoryBulkDeleteResponse[]
): CategoryBulkDeleteResponse {
  const merged: CategoryBulkDeleteResponse = {
    dry_run: reports.every(report => report.dry_run),
    deleted: [],
    skipped: [],
    not_found: [],
    deleted_count: 0,
    skipped_count: 0
  }

  for (const report of reports) {
    merged.deleted.push(...report.deleted)
    merged.skipped.push(...report.skipped)
    merged.not_found.push(...report.not_found)
    merged.deleted_count += report.deleted_count
    merged.skipped_count += report.skipped_count
  }

  return merged
}
// END issue#146 cluster

export const useCategoryStore = defineStore('adminCategories', () => {
  const categories = ref<Category[]>([])
  const categoryOptions = ref<Category[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })

  const totalCategories = computed(() => pagination.value.count)

  async function fetchCategories(params: CategoryListParams = {}): Promise<void> {
    loading.value = true
    error.value = null

    try {
      const response = await categoriesApi.list({
        page: params.page || pagination.value.page,
        page_size: params.page_size || pagination.value.pageSize,
        ...params
      })

      categories.value = response.results
      pagination.value = {
        count: response.count,
        page: params.page || pagination.value.page,
        pageSize: params.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch categories'
      categories.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchCategoryOptions(): Promise<void> {
    try {
      const items: Category[] = []
      let page = 1
      let hasNext = true

      while (hasNext && page <= 20) {
        const response = await categoriesApi.list({
          page,
          page_size: 100,
          ordering: 'name'
        })
        items.push(...response.results)
        hasNext = !!response.next
        page += 1
      }

      categoryOptions.value = items
    } catch {
      categoryOptions.value = []
    }
  }

  async function createCategory(data: CategoryCreateRequest): Promise<Category | null> {
    loading.value = true
    error.value = null

    try {
      const created = await categoriesApi.create(data)
      await Promise.all([fetchCategories({ page: 1 }), fetchCategoryOptions()])
      return created
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to create category'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateCategory(id: number, data: CategoryUpdateRequest): Promise<Category | null> {
    loading.value = true
    error.value = null

    try {
      const updated = await categoriesApi.update(id, data)
      await Promise.all([fetchCategories(), fetchCategoryOptions()])
      return updated
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update category'
      return null
    } finally {
      loading.value = false
    }
  }

  async function deleteCategory(id: number): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await categoriesApi.delete(id)
      await Promise.all([fetchCategories(), fetchCategoryOptions()])
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete category'
      return false
    } finally {
      loading.value = false
    }
  }

  function getCategoryNameById(id: number | null): string {
    if (!id) return '-'
    return categoryOptions.value.find(category => category.id === id)?.name || `#${id}`
  }

  // ── Categories import and bulk delete (issue #146) ─────────
  // BEGIN issue#146 cluster

  const importing = ref(false)
  const importResult = ref<CategoryImportResult | null>(null)
  const bulkBusy = ref(false)
  /** The last bulk-delete report (dry-run preview or the applied run). */
  const bulkDeleteReport = ref<CategoryBulkDeleteResponse | null>(null)

  async function importCategories(kind: CategoryImportKind, file: File): Promise<CategoryImportResult | null> {
    importing.value = true
    error.value = null
    importResult.value = null

    try {
      const result = await categoriesApi.importCategories(kind, file)
      importResult.value = result
      if (result.created > 0) {
        await Promise.all([fetchCategories({ page: 1 }), fetchCategoryOptions()])
      }
      return result
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to import categories'
      return null
    } finally {
      importing.value = false
    }
  }

  /** Runs one bulk-delete pass over the id batches and merges the reports. */
  async function runBulkDelete(ids: number[], dryRun: boolean): Promise<CategoryBulkDeleteResponse | null> {
    const reports: CategoryBulkDeleteResponse[] = []
    for (const batch of chunkBulkIds(ids)) {
      reports.push(await categoriesApi.bulkDelete({ ids: batch, dry_run: dryRun }))
    }
    return mergeBulkDeleteReports(reports)
  }

  /** Dry-run preview: reports what `applyBulkDelete` would do, deletes nothing. */
  async function previewBulkDelete(ids: number[]): Promise<CategoryBulkDeleteResponse | null> {
    bulkBusy.value = true
    error.value = null
    bulkDeleteReport.value = null

    try {
      const report = await runBulkDelete(ids, true)
      bulkDeleteReport.value = report
      return report
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to preview the bulk delete'
      return null
    } finally {
      bulkBusy.value = false
    }
  }

  /** Applies the bulk delete and refreshes the list with what actually happened. */
  async function applyBulkDelete(ids: number[]): Promise<CategoryBulkDeleteResponse | null> {
    bulkBusy.value = true
    error.value = null

    try {
      const report = await runBulkDelete(ids, false)
      bulkDeleteReport.value = report
      await Promise.all([fetchCategories(), fetchCategoryOptions()])
      return report
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete the selected categories'
      return null
    } finally {
      bulkBusy.value = false
    }
  }

  function clearImportResult(): void {
    importResult.value = null
  }

  function clearBulkDeleteReport(): void {
    bulkDeleteReport.value = null
  }
  // END issue#146 cluster

  // ── Categories menu, ordering and featured (issue #148) ─────
  // BEGIN issue#148 cluster

  const featured = ref<FeaturedCategory[]>([])
  const featuredLoading = ref(false)
  const featuredBusy = ref(false)

  /** Every category in display order (all pages), backing the ordering modal. */
  const orderingRows = ref<Category[]>([])

  async function fetchOrderingRows(): Promise<void> {
    try {
      const items: Category[] = []
      let page = 1
      let hasNext = true

      while (hasNext && page <= 50) {
        const response = await categoriesApi.list({
          page,
          page_size: 100,
          ordering: 'display_order'
        })
        items.push(...response.results)
        hasNext = !!response.next
        page += 1
      }

      orderingRows.value = items
    } catch {
      orderingRows.value = []
    }
  }

  async function fetchFeatured(): Promise<void> {
    featuredLoading.value = true
    try {
      featured.value = await categoriesApi.featuredList()
    } catch {
      featured.value = []
    } finally {
      featuredLoading.value = false
    }
  }

  /** One menu-visibility mutation (mark-as-menu / remove-from-menu). */
  async function setMenuVisibility(id: number, showInMenu: boolean): Promise<boolean> {
    error.value = null
    try {
      await (showInMenu ? categoriesApi.markAsMenu(id) : categoriesApi.removeFromMenu(id))
      await fetchCategories()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update the menu visibility'
      return false
    }
  }

  /** Menu visibility for a whole selection (`bulk-menu-update`). */
  async function bulkMenuVisibility(ids: number[], showInMenu: boolean): Promise<boolean> {
    bulkBusy.value = true
    error.value = null
    try {
      await categoriesApi.bulkMenuUpdate({ ids, show_in_menu: showInMenu })
      await fetchCategories()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update the menu visibility'
      return false
    } finally {
      bulkBusy.value = false
    }
  }

  /** Sets one category's display order (`reorder`). */
  async function reorderCategory(id: number, displayOrder: number): Promise<boolean> {
    try {
      await categoriesApi.reorder(id, { display_order: displayOrder })
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to reorder the category'
      return false
    }
  }

  /**
   * Saves a whole ordering pass: each entry posts its new `display_order`.
   * Stops on the first failure and reports it; a successful pass refreshes
   * the list.
   */
  async function reorderCategories(
    items: Array<{ id: number; display_order: number }>
  ): Promise<boolean> {
    bulkBusy.value = true
    error.value = null
    try {
      for (const item of items) {
        const ok = await reorderCategory(item.id, item.display_order)
        if (!ok) return false
      }
      await fetchCategories()
      return true
    } finally {
      bulkBusy.value = false
    }
  }

  /** One featured-state mutation (feature / unfeature) plus a list refresh. */
  async function setFeatured(id: number, featuredState: boolean): Promise<boolean> {
    featuredBusy.value = true
    error.value = null
    try {
      await (featuredState ? categoriesApi.feature(id) : categoriesApi.unfeature(id))
      await Promise.all([fetchCategories(), fetchCategoryOptions(), fetchFeatured()])
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update the featured state'
      return false
    } finally {
      featuredBusy.value = false
    }
  }

  /** Uploads/replaces the featured icon (multipart). */
  async function uploadFeaturedIcon(id: number, file: File): Promise<boolean> {
    featuredBusy.value = true
    error.value = null
    try {
      await categoriesApi.setFeaturedIcon(id, file)
      await Promise.all([fetchCategories(), fetchCategoryOptions(), fetchFeatured()])
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to upload the featured icon'
      return false
    } finally {
      featuredBusy.value = false
    }
  }

  /** Removes the featured icon (refused while the category is featured). */
  async function deleteFeaturedIcon(id: number): Promise<boolean> {
    featuredBusy.value = true
    error.value = null
    try {
      await categoriesApi.removeFeaturedIcon(id)
      await Promise.all([fetchCategories(), fetchCategoryOptions(), fetchFeatured()])
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to remove the featured icon'
      return false
    } finally {
      featuredBusy.value = false
    }
  }

  /** Reorders all featured categories (every id exactly once). */
  async function reorderFeaturedCategories(categoryIds: number[]): Promise<boolean> {
    featuredBusy.value = true
    error.value = null
    try {
      featured.value = await categoriesApi.reorderFeatured({ category_ids: categoryIds })
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to reorder the featured categories'
      return false
    } finally {
      featuredBusy.value = false
    }
  }
  // END issue#148 cluster

  function setPage(page: number): void {
    pagination.value.page = page
    fetchCategories({ page })
  }

  function clearError(): void {
    error.value = null
  }

  return {
    categories,
    categoryOptions,
    loading,
    error,
    pagination,
    totalCategories,
    fetchCategories,
    fetchCategoryOptions,
    createCategory,
    updateCategory,
    deleteCategory,
    getCategoryNameById,
    setPage,
    clearError,
    // issue #146: categories import and bulk delete
    importing,
    importResult,
    bulkBusy,
    bulkDeleteReport,
    importCategories,
    previewBulkDelete,
    applyBulkDelete,
    clearImportResult,
    clearBulkDeleteReport,
    // issue #148: menu, ordering and featured
    featured,
    featuredLoading,
    featuredBusy,
    orderingRows,
    fetchFeatured,
    fetchOrderingRows,
    setMenuVisibility,
    bulkMenuVisibility,
    reorderCategory,
    reorderCategories,
    setFeatured,
    uploadFeaturedIcon,
    deleteFeaturedIcon,
    reorderFeaturedCategories
  }
})
