<script setup lang="ts">
import { formatDate as formatDateValue } from '@/utils/format'
import { ref, onMounted } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useAdminReviewStore, reviewStatusKey, REVIEW_STATUS } from '@/stores/admin/reviewStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { AdminReview } from '@/api/types'

const reviewStore = useAdminReviewStore()
// Permission seam (issue #123): approve/reject need their review permissions.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const statusFilter = ref<number | ''>('')
const ratingFilter = ref<number | ''>('')
const searchTimeout = ref<number | null>(null)

const showDetailModal = ref(false)
const selectedReview = ref<AdminReview | null>(null)
const confirmAction = ref<{ type: 'approve' | 'reject'; review: AdminReview } | null>(null)
const actionError = ref('')

const statusOptions = [
  { value: REVIEW_STATUS.PENDING, label: 'Pending' },
  { value: REVIEW_STATUS.APPROVED, label: 'Approved' },
  { value: REVIEW_STATUS.REJECTED, label: 'Rejected' }
]

const ratingOptions = [5, 4, 3, 2, 1].map(value => ({ value, label: `${value} star${value > 1 ? 's' : ''}` }))

const columns = [
  { key: 'product', label: 'Product', width: '180px' },
  { key: 'reviewer', label: 'Reviewer', width: '160px' },
  { key: 'rating', label: 'Rating', width: '110px' },
  { key: 'title', label: 'Review' },
  { key: 'status', label: 'Status', width: '110px' },
  { key: 'created_at', label: 'Date', width: '110px' },
  { key: 'actions', label: 'Actions', width: '220px' }
]

onMounted(() => {
  void reviewStore.fetchReviews()
})

const applyFilters = () => {
  void reviewStore.fetchReviews({
    search: searchQuery.value.trim() || undefined,
    status: statusFilter.value === '' ? undefined : Number(statusFilter.value),
    rating: ratingFilter.value === '' ? undefined : Number(ratingFilter.value),
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || statusFilter.value !== '' || ratingFilter.value !== '')

const clearFilters = () => {
  searchQuery.value = ''
  statusFilter.value = ''
  ratingFilter.value = ''
  applyFilters()
}

const handleRowClick = (review: AdminReview) => {
  selectedReview.value = review
  actionError.value = ''
  showDetailModal.value = true
}

const requestAction = (type: 'approve' | 'reject', review: AdminReview, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmAction.value = { type, review }
}

const runAction = async () => {
  if (!confirmAction.value) return
  const { type, review } = confirmAction.value

  const result = type === 'approve'
    ? await reviewStore.approveReview(review.id)
    : await reviewStore.rejectReview(review.id)

  confirmAction.value = null
  if (result.success) {
    showDetailModal.value = false
    selectedReview.value = null
  } else {
    actionError.value = result.error || 'Action failed'
    showDetailModal.value = true
  }
}

const formatDate = (value?: string | null) => formatDateValue(value, { fallback: '-' })
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Reviews</h1>
      <p class="text-gray-500 mt-1">Moderate customer product reviews</p>
    </div>

    <div v-if="reviewStore.error" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ reviewStore.error }}
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search reviews..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            v-model="statusFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in statusOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Rating</label>
          <select
            v-model="ratingFilter"
            class="w-32 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in ratingOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <button
          v-if="hasFilters()"
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="clearFilters"
        >
          Clear
        </button>
        <div class="text-sm text-gray-500 ml-auto">
          {{ reviewStore.pagination.count }} reviews
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="reviewStore.reviews"
      :loading="reviewStore.loading"
      @row-click="handleRowClick"
    >
      <template #product="{ row }">
        <span class="font-medium">{{ row.product?.name || '-' }}</span>
      </template>
      <template #reviewer="{ row }">
        <div>
          <p class="font-medium">{{ row.reviewer?.full_name || 'Customer' }}</p>
          <p v-if="row.reviewer?.email" class="text-xs text-gray-500">{{ row.reviewer.email }}</p>
        </div>
      </template>
      <template #rating="{ row }">
        <div class="flex items-center gap-1">
          <svg
            v-for="i in 5"
            :key="i"
            class="w-4 h-4"
            :class="i <= row.rating ? 'text-yellow-400' : 'text-gray-200'"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        </div>
      </template>
      <template #title="{ row }">
        <div class="max-w-md">
          <p class="font-medium text-gray-900 truncate">{{ row.title }}</p>
          <p class="text-xs text-gray-500 truncate">{{ row.body }}</p>
        </div>
      </template>
      <template #status="{ row }">
        <StatusBadge :status="reviewStatusKey(row.status)" size="sm" />
      </template>
      <template #created_at="{ value }">
        {{ formatDate(value) }}
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            v-if="reviewStatusKey(row.status) !== 'APPROVED' && can(ADMIN_PERMISSIONS.approveReview)"
            class="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
            @click="requestAction('approve', row)"
          >
            Approve
          </button>
          <button
            v-if="reviewStatusKey(row.status) !== 'REJECTED' && can(ADMIN_PERMISSIONS.rejectReview)"
            class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestAction('reject', row)"
          >
            Reject
          </button>
          <button
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="handleRowClick(row)"
          >
            View
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="reviewStore.pagination.count > reviewStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!reviewStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="reviewStore.setPage(reviewStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ reviewStore.pagination.page }} of {{ Math.ceil(reviewStore.pagination.count / reviewStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!reviewStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="reviewStore.setPage(reviewStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <FormModal
      :show="showDetailModal"
      title="Review Details"
      size="lg"
      @close="showDetailModal = false"
    >
      <div v-if="selectedReview" class="space-y-4">
        <div class="flex items-center gap-2">
          <div class="flex">
            <svg
              v-for="i in 5"
              :key="i"
              class="w-5 h-5"
              :class="i <= selectedReview.rating ? 'text-yellow-400' : 'text-gray-200'"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
          </div>
          <StatusBadge :status="reviewStatusKey(selectedReview.status)" />
          <span
            v-if="selectedReview.is_verified_purchase"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-700"
          >
            Verified Purchase
          </span>
        </div>

        <div>
          <h3 class="text-lg font-semibold text-gray-900">{{ selectedReview.title }}</h3>
          <p class="text-gray-600 mt-1">{{ selectedReview.body }}</p>
        </div>

        <div class="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p class="text-gray-500">Product</p>
            <p class="font-medium text-gray-900">{{ selectedReview.product?.name || '-' }}</p>
          </div>
          <div>
            <p class="text-gray-500">Reviewer</p>
            <p class="font-medium text-gray-900">{{ selectedReview.reviewer?.full_name || 'Customer' }}</p>
            <p v-if="selectedReview.reviewer?.email" class="text-gray-500">{{ selectedReview.reviewer.email }}</p>
            <p v-if="selectedReview.reviewer?.username" class="text-gray-500">@{{ selectedReview.reviewer.username }}</p>
          </div>
          <div>
            <p class="text-gray-500">Submitted</p>
            <p class="font-medium text-gray-900">{{ formatDate(selectedReview.created_at) }}</p>
          </div>
          <div>
            <p class="text-gray-500">Approved</p>
            <p class="font-medium text-gray-900">
              {{ selectedReview.approved_at ? `${formatDate(selectedReview.approved_at)}${selectedReview.approved_by?.full_name ? ` by ${selectedReview.approved_by.full_name}` : ''}` : '-' }}
            </p>
          </div>
        </div>

        <p v-if="actionError" class="text-sm text-red-600">{{ actionError }}</p>
      </div>

      <template #actions>
        <button
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showDetailModal = false"
        >
          Close
        </button>
        <button
          v-if="selectedReview && reviewStatusKey(selectedReview.status) !== 'REJECTED' && can(ADMIN_PERMISSIONS.rejectReview)"
          class="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
          @click="requestAction('reject', selectedReview)"
        >
          Reject
        </button>
        <button
          v-if="selectedReview && reviewStatusKey(selectedReview.status) !== 'APPROVED' && can(ADMIN_PERMISSIONS.approveReview)"
          class="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700"
          @click="requestAction('approve', selectedReview)"
        >
          Approve
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!confirmAction"
      :title="confirmAction?.type === 'approve' ? 'Approve Review' : 'Reject Review'"
      :message="confirmAction?.type === 'approve'
        ? 'Approve this review? It becomes visible on the product page.'
        : 'Reject this review? It stays hidden and the customer may submit a new one.'"
      :confirm-text="confirmAction?.type === 'approve' ? 'Approve' : 'Reject'"
      :variant="confirmAction?.type === 'approve' ? 'primary' : 'danger'"
      @confirm="runAction"
      @cancel="confirmAction = null"
    />
  </div>
</template>
