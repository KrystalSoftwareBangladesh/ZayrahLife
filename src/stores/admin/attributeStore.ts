import { defineStore } from 'pinia'
import { ref } from 'vue'
import { attributesApi, attributeValuesApi } from '@/api/attributes'
import { formatApiError } from '@/utils/apiErrors'
import type {
  Attribute,
  AttributeCreateRequest,
  AttributeListParams,
  AttributeUpdateRequest,
  AttributeValue,
  AttributeValueCreateRequest,
  AttributeValueListParams,
  AttributeValueUpdateRequest
} from '@/api/types'

export interface AttributeActionResult {
  success: boolean
  error?: string
  message?: string
  attribute?: Attribute
  value?: AttributeValue
}

interface ListState<TParams> {
  count: number
  page: number
  pageSize: number
  hasNext: boolean
  hasPrevious: boolean
  filters: TParams
}

function emptyListState<TParams>(): ListState<TParams> {
  return {
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false,
    filters: {} as TParams
  }
}

/**
 * Admin state for product attributes and their values: the surface that
 * manages the storefront catalog facets (`products/attribute-facets/`).
 * Values are loaded per selected attribute.
 */
export const useAdminAttributeStore = defineStore('adminAttributes', () => {
  const attributes = ref<Attribute[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref<ListState<AttributeListParams>>(emptyListState<AttributeListParams>())

  const selectedAttributeId = ref<number | null>(null)
  const values = ref<AttributeValue[]>([])
  const valuesLoading = ref(false)
  const valuesError = ref<string | null>(null)
  const valuesPagination = ref<ListState<AttributeValueListParams>>(emptyListState<AttributeValueListParams>())

  async function fetchAttributes(params: AttributeListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    pagination.value.filters = { ...pagination.value.filters, ...params }

    try {
      const merged = pagination.value.filters
      const page = merged.page || pagination.value.page
      const pageSize = merged.page_size || pagination.value.pageSize
      const response = await attributesApi.list({ ...merged, page, page_size: pageSize })

      attributes.value = response.results ?? []
      pagination.value = {
        count: response.count ?? attributes.value.length,
        page,
        pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous,
        filters: merged
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch attributes')
      attributes.value = []
    } finally {
      loading.value = false
    }
  }

  function setAttributePage(page: number): void {
    void fetchAttributes({ page })
  }

  /** Creates an attribute; the slug is generated server-side. */
  async function createAttribute(data: AttributeCreateRequest): Promise<AttributeActionResult> {
    error.value = null
    try {
      const attribute = await attributesApi.create(data)
      await fetchAttributes({ page: pagination.value.page })
      return { success: true, message: `Attribute “${attribute.name}” created.`, attribute }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the attribute')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function updateAttribute(id: number, data: AttributeUpdateRequest): Promise<AttributeActionResult> {
    error.value = null
    try {
      const attribute = await attributesApi.update(id, data)
      await fetchAttributes({ page: pagination.value.page })
      return { success: true, message: `Attribute “${attribute.name}” updated.`, attribute }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the attribute')
      error.value = message
      return { success: false, error: message }
    }
  }

  /**
   * Soft-deletes an attribute and its values. The API refuses while an
   * active product uses one of its values; that message is surfaced.
   */
  async function deleteAttribute(id: number): Promise<AttributeActionResult> {
    error.value = null
    try {
      await attributesApi.remove(id)
      if (selectedAttributeId.value === id) clearSelection()
      await fetchAttributes({ page: pagination.value.page })
      return { success: true, message: 'Attribute deleted.' }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the attribute')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function fetchValues(params: AttributeValueListParams = {}): Promise<void> {
    valuesLoading.value = true
    valuesError.value = null
    valuesPagination.value.filters = { ...valuesPagination.value.filters, ...params }

    try {
      const merged = valuesPagination.value.filters
      const page = merged.page || valuesPagination.value.page
      const pageSize = merged.page_size || valuesPagination.value.pageSize
      const response = await attributeValuesApi.list({ ...merged, page, page_size: pageSize })

      values.value = response.results ?? []
      valuesPagination.value = {
        count: response.count ?? values.value.length,
        page,
        pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous,
        filters: merged
      }
    } catch (err) {
      valuesError.value = formatApiError(err, 'Failed to fetch attribute values')
      values.value = []
    } finally {
      valuesLoading.value = false
    }
  }

  /** Loads the values of one attribute (the table's selected row). */
  function selectAttribute(attribute: Attribute | null): void {
    selectedAttributeId.value = attribute?.id ?? null
    values.value = []
    valuesPagination.value = emptyListState<AttributeValueListParams>()
    if (attribute) void fetchValues({ attribute: attribute.id, page: 1 })
  }

  function clearSelection(): void {
    selectAttribute(null)
  }

  function setValuePage(page: number): void {
    void fetchValues({ page })
  }

  /** Get-or-create: an equivalent existing value answers 200 and is returned. */
  async function createValue(data: AttributeValueCreateRequest): Promise<AttributeActionResult> {
    valuesError.value = null
    try {
      const value = await attributeValuesApi.create(data)
      await fetchValues({ page: valuesPagination.value.page })
      return { success: true, message: `Value “${value.value}” saved.`, value }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the attribute value')
      valuesError.value = message
      return { success: false, error: message }
    }
  }

  async function updateValue(id: number, data: AttributeValueUpdateRequest): Promise<AttributeActionResult> {
    valuesError.value = null
    try {
      const value = await attributeValuesApi.update(id, data)
      await fetchValues({ page: valuesPagination.value.page })
      return { success: true, message: `Value “${value.value}” updated.`, value }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the attribute value')
      valuesError.value = message
      return { success: false, error: message }
    }
  }

  /** Soft-deletes a value; refused while an active product uses it. */
  async function deleteValue(id: number): Promise<AttributeActionResult> {
    valuesError.value = null
    try {
      await attributeValuesApi.remove(id)
      await fetchValues({ page: valuesPagination.value.page })
      return { success: true, message: 'Attribute value deleted.' }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the attribute value')
      valuesError.value = message
      return { success: false, error: message }
    }
  }

  function clearError(): void {
    error.value = null
    valuesError.value = null
  }

  return {
    attributes,
    loading,
    error,
    pagination,
    selectedAttributeId,
    values,
    valuesLoading,
    valuesError,
    valuesPagination,
    fetchAttributes,
    setAttributePage,
    createAttribute,
    updateAttribute,
    deleteAttribute,
    fetchValues,
    selectAttribute,
    clearSelection,
    setValuePage,
    createValue,
    updateValue,
    deleteValue,
    clearError
  }
})
