import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { suppliersApi } from '@/api/suppliers'
import type {
  ApiError,
  SupplierCreateRequest,
  SupplierDetail,
  SupplierList,
  SupplierListParams,
  SupplierPaymentType,
  SupplierUpdateRequest
} from '@/api/types'
import { ADMIN_PERMISSIONS, useAdminPermissions } from '@/composables/useAdminPermissions'

export const useSupplierStore = defineStore('adminSuppliers', () => {
  // Permission seam for destructive actions (see useAdminPermissions docs).
  const { can } = useAdminPermissions()

  const suppliers = ref<SupplierList[]>([])
  const currentSupplier = ref<SupplierDetail | null>(null)
  // No mock purchase-order seed: purchase orders live behind the purchases API
  // (see usePurchaseStore). Nothing here fabricates rows.
  const loading = ref(false)
  const error = ref<string | null>(null)

  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })

  const activeSuppliers = computed(() => suppliers.value)
  const totalSuppliers = computed(() => pagination.value.count)
  const codSuppliers = computed(() => suppliers.value.filter(supplier => supplier.payment_type === 'COD').length)
  const creditSuppliers = computed(() => suppliers.value.filter(supplier => supplier.payment_type === 'CREDIT').length)
  const prepaidSuppliers = computed(() => suppliers.value.filter(supplier => supplier.payment_type === 'PREPAID').length)

  async function fetchSuppliers(params: SupplierListParams = {}): Promise<void> {
    loading.value = true
    error.value = null

    try {
      const response = await suppliersApi.list({
        page: params.page || pagination.value.page,
        page_size: params.page_size || pagination.value.pageSize,
        ...params
      })

      suppliers.value = response.results
      pagination.value = {
        count: response.count,
        page: params.page || pagination.value.page,
        pageSize: params.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch suppliers'
      suppliers.value = []
    } finally {
      loading.value = false
    }
  }

  async function getSupplierById(id: number): Promise<SupplierDetail | null> {
    loading.value = true
    error.value = null

    try {
      const supplier = await suppliersApi.getById(id)
      currentSupplier.value = supplier
      return supplier
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to fetch supplier'
      return null
    } finally {
      loading.value = false
    }
  }

  async function createSupplier(data: SupplierCreateRequest): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await suppliersApi.create(data)
      await fetchSuppliers({ page: 1 })
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to create supplier'
      return false
    } finally {
      loading.value = false
    }
  }

  async function updateSupplier(id: number, data: SupplierUpdateRequest): Promise<boolean> {
    loading.value = true
    error.value = null

    try {
      await suppliersApi.update(id, data)
      await fetchSuppliers()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to update supplier'
      return false
    } finally {
      loading.value = false
    }
  }

  async function deleteSupplier(id: number): Promise<boolean> {
    if (!can(ADMIN_PERMISSIONS.deleteSupplier)) {
      error.value = 'You do not have permission to delete suppliers.'
      return false
    }

    loading.value = true
    error.value = null

    try {
      await suppliersApi.delete(id)
      await fetchSuppliers()
      return true
    } catch (err) {
      const apiError = err as ApiError
      error.value = apiError.message || 'Failed to delete supplier'
      return false
    } finally {
      loading.value = false
    }
  }

  async function updateSupplierNotes(id: number, notes: string): Promise<boolean> {
    return updateSupplier(id, { notes })
  }

  function setPage(page: number): void {
    pagination.value.page = page
    fetchSuppliers({ page })
  }

  function setPaymentTypeFilter(paymentType: SupplierPaymentType | ''): void {
    fetchSuppliers({ payment_type: paymentType || undefined, page: 1 })
  }

  function clearError(): void {
    error.value = null
  }

  return {
    suppliers,
    currentSupplier,
    loading,
    error,
    pagination,
    activeSuppliers,
    totalSuppliers,
    codSuppliers,
    creditSuppliers,
    prepaidSuppliers,
    fetchSuppliers,
    getSupplierById,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    updateSupplierNotes,
    setPage,
    setPaymentTypeFilter,
    clearError
  }
})
