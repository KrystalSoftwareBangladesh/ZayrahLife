<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useNotificationStore } from '@/stores/admin/notificationStore'
import type { OrderNotificationRecipient, OrderNotificationRecipientRequest } from '@/api/types'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

// Permission seam (issue #170): recipient CRUD follows the standard
// `email_api.*_ordernotificationrecipient` model permissions.
const { can } = useAdminPermissions()

const notificationStore = useNotificationStore()

const searchQuery = ref('')
const searchTimeout = ref<number | null>(null)

const showFormModal = ref(false)
const selectedRecipient = ref<OrderNotificationRecipient | null>(null)
const submitting = ref(false)
const formError = ref('')

const deleteTarget = ref<OrderNotificationRecipient | null>(null)
const deleteRunning = ref(false)
const actionError = ref('')
const notice = ref('')

const form = reactive({
  email: '',
  name: '',
  isActive: true
})

const columns = [
  { key: 'email', label: 'Email', width: '260px' },
  { key: 'name', label: 'Label', width: '180px' },
  { key: 'status', label: 'Status', width: '120px' },
  { key: 'updated', label: 'Updated', width: '170px' },
  { key: 'actions', label: 'Actions', width: '160px' }
]

const isCreate = computed(() => selectedRecipient.value === null)
const title = computed(() => (isCreate.value ? 'Add Recipient' : 'Edit Recipient'))

onMounted(() => {
  void notificationStore.fetchRecipients()
})

watch(() => showFormModal.value, open => {
  if (!open) return
  form.email = selectedRecipient.value?.email ?? ''
  form.name = selectedRecipient.value?.name ?? ''
  form.isActive = selectedRecipient.value?.is_active ?? true
  formError.value = ''
})

const applySearch = () => {
  void notificationStore.fetchRecipients({ search: searchQuery.value.trim() || undefined, page: 1 })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applySearch, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value)

const clearFilters = () => {
  searchQuery.value = ''
  applySearch()
}

const formatDateTime = (value: string | null) => {
  return value
    ? new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '-'
}

const openCreate = () => {
  selectedRecipient.value = null
  actionError.value = ''
  notice.value = ''
  showFormModal.value = true
}

const openEdit = (recipient: OrderNotificationRecipient, event?: Event) => {
  event?.stopPropagation()
  selectedRecipient.value = recipient
  actionError.value = ''
  notice.value = ''
  showFormModal.value = true
}

const submit = async () => {
  formError.value = ''
  if (!form.email.trim()) {
    formError.value = 'The recipient needs an email address.'
    return
  }

  submitting.value = true
  const payload: OrderNotificationRecipientRequest = {
    email: form.email.trim(),
    name: form.name.trim(),
    is_active: form.isActive
  }
  const result = selectedRecipient.value
    ? await notificationStore.updateRecipient(selectedRecipient.value.id, payload)
    : await notificationStore.createRecipient(payload)
  submitting.value = false

  if (result.success) {
    showFormModal.value = false
    notice.value = selectedRecipient.value ? 'Recipient updated.' : 'Recipient added.'
  } else {
    formError.value = result.error || 'Failed to save the recipient'
  }
}

const requestDelete = (recipient: OrderNotificationRecipient, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  deleteTarget.value = recipient
}

const runDelete = async () => {
  if (!deleteTarget.value || deleteRunning.value) return
  deleteRunning.value = true
  const result = await notificationStore.removeRecipient(deleteTarget.value.id)
  deleteRunning.value = false
  deleteTarget.value = null
  if (result.success) notice.value = 'Recipient removed.'
  else actionError.value = result.error || 'Failed to remove the recipient'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Order Notifications</h1>
        <p class="text-gray-500 mt-1">Internal addresses notified when an order is placed or cancelled</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addOrderNotificationRecipient)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreate"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Add Recipient
      </button>
    </div>

    <div v-if="notificationStore.error || actionError" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ actionError || notificationStore.error }}
    </div>
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search by email or label..."
            @input="handleSearch"
          />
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
          {{ notificationStore.pagination.count }} recipients
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="notificationStore.recipients"
      :loading="notificationStore.loading"
    >
      <template #email="{ row }">
        <p class="font-medium text-gray-900">{{ row.email }}</p>
      </template>
      <template #name="{ row }">
        <p class="text-gray-700">{{ row.name || '—' }}</p>
      </template>
      <template #status="{ row }">
        <span
          class="px-2 py-0.5 text-xs font-medium rounded-full"
          :class="row.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
        >
          {{ row.is_active ? 'Active' : 'Paused' }}
        </span>
      </template>
      <template #updated="{ row }">
        {{ formatDateTime(row.updated_at) }}
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeOrderNotificationRecipient)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEdit(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteOrderNotificationRecipient)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete(row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="notificationStore.pagination.count > notificationStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!notificationStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="notificationStore.setPage(notificationStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ notificationStore.pagination.page }} of {{ Math.ceil(notificationStore.pagination.count / notificationStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!notificationStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="notificationStore.setPage(notificationStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <FormModal
      :show="showFormModal"
      :title="title"
      @close="showFormModal = false"
      @submit="submit"
    >
      <div class="space-y-4">
        <FormInput v-model="form.email" label="Email" type="email" placeholder="warehouse@example.com" />
        <FormInput v-model="form.name" label="Label (optional)" placeholder="e.g. Warehouse or a person" />
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="form.isActive"
            type="checkbox"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          Active (receives order notifications)
        </label>
        <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
      </div>

      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showFormModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
        >
          {{ submitting ? 'Saving...' : 'Save' }}
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!deleteTarget"
      title="Remove Recipient"
      :message="deleteTarget ? `Remove ${deleteTarget.email} from the order notifications?` : ''"
      confirm-text="Remove"
      variant="danger"
      @confirm="runDelete"
      @cancel="deleteTarget = null"
    />
  </div>
</template>
