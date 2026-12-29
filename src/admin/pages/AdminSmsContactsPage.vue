<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { formatDateTime as formatDateTimeValue } from '@/utils/format'
import { onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatCard from '@/components/admin/StatCard.vue'
import FormInput from '@/components/admin/FormInput.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import ContactImportModal, { type ContactImportPayload } from '@/components/marketing/ContactImportModal.vue'
import ContactListDetailModal from '@/components/marketing/ContactListDetailModal.vue'
import DoNotMessagePanel from '@/components/marketing/DoNotMessagePanel.vue'
import { useSmsContactStore } from '@/stores/admin/smsContactStore'
import type {
  SmsContactImportReport,
  SmsContactList
} from '@/api/types'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const contactStore = useSmsContactStore()
// Permission seam (issue #170): list create/import append/delete gate via
// the verified map (appending imports needs change_smscontactlist).
const { can } = useAdminPermissions()

const searchQuery = ref('')
const searchTimeout = ref<number | null>(null)

const importModal = ref<{ open: boolean; mode: 'create' | 'append'; list: SmsContactList | null }>({
  open: false,
  mode: 'create',
  list: null
})
const importReport = ref<SmsContactImportReport | null>(null)
const previewing = ref(false)
const importing = ref(false)
const importError = ref('')

const showContacts = ref(false)

const deleteTarget = ref<SmsContactList | null>(null)
const deleteRunning = ref(false)
const actionError = ref('')
const notice = ref('')

const columns = [
  { key: 'name', label: 'List', width: '220px' },
  { key: 'source', label: 'Source', width: '180px' },
  { key: 'contacts', label: 'Numbers', width: '110px' },
  { key: 'consent', label: 'Consent', width: '120px' },
  { key: 'created', label: 'Created', width: '150px' },
  { key: 'actions', label: 'Actions', width: '260px' }
]

onMounted(() => {
  void contactStore.fetchLists()
  void contactStore.fetchDoNotMessage()
  void contactStore.fetchSummaries()
})

const applySearch = () => {
  void contactStore.fetchLists({ search: searchQuery.value.trim() || undefined, page: 1 })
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

const formatDateTime = (value: string | null) => formatDateTimeValue(value, { fallback: '-' })

const openCreate = () => {
  importModal.value = { open: true, mode: 'create', list: null }
  importReport.value = null
  importError.value = ''
  notice.value = ''
  actionError.value = ''
}

const openAppend = (list: SmsContactList, event?: Event) => {
  event?.stopPropagation()
  importModal.value = { open: true, mode: 'append', list }
  importReport.value = null
  importError.value = ''
  notice.value = ''
  actionError.value = ''
}

const closeImport = () => {
  importModal.value.open = false
  importReport.value = null
}

const sourceOf = (payload: ContactImportPayload) => ({
  ...(payload.text !== undefined ? { text: payload.text } : {}),
  ...(payload.file ? { file: payload.file } : {}),
  ...(payload.add_leading_zero !== undefined ? { add_leading_zero: payload.add_leading_zero } : {})
})

const handlePreview = async (payload: ContactImportPayload) => {
  if (!importModal.value.open) return
  previewing.value = true
  importError.value = ''
  importReport.value = null

  const source = sourceOf(payload)
  const result = importModal.value.mode === 'append' && importModal.value.list
    ? await contactStore.previewAppend(importModal.value.list.id, source)
    : await contactStore.previewImport(source)
  previewing.value = false

  if (result.success && result.result) {
    importReport.value = result.result
  } else {
    importError.value = result.error || 'Failed to preview the import'
  }
}

const handleConfirm = async (payload: ContactImportPayload) => {
  if (!importModal.value.open) return
  importing.value = true
  importError.value = ''

  const source = {
    ...sourceOf(payload),
    consent_confirmed: payload.consent_confirmed
  }

  const result = importModal.value.mode === 'append' && importModal.value.list
    ? await contactStore.appendContacts(importModal.value.list.id, {
      ...source,
      ...(payload.source !== undefined ? { source: payload.source } : {})
    })
    : await contactStore.createList({
      name: payload.name ?? '',
      source: payload.source ?? '',
      ...source
    })
  importing.value = false

  if (result.success && result.result) {
    const report = 'import' in result.result ? result.result.import : result.result
    closeImport()
    notice.value = `${report.to_add} numbers added (${report.invalid} rejected, ${report.do_not_message} on the do-not-message list).`
  } else {
    importError.value = result.error || 'Failed to import the numbers'
  }
}

const openContacts = (list: SmsContactList, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  void contactStore.fetchContacts(list, { page: 1 })
  showContacts.value = true
}

const handleContactSearch = (term: string) => {
  const list = contactStore.activeList
  if (list) void contactStore.fetchContacts(list, { search: term, page: 1 })
}

const requestDelete = (list: SmsContactList, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  deleteTarget.value = list
}

const runDelete = async () => {
  if (!deleteTarget.value || deleteRunning.value) return
  deleteRunning.value = true
  const result = await contactStore.removeList(deleteTarget.value.id)
  deleteRunning.value = false
  deleteTarget.value = null
  if (result.success) notice.value = 'Contact list deleted.'
  else actionError.value = result.error || 'Failed to delete the contact list'
}

const handleDnmAdd = async (payload: { address: string; note: string }) => {
  actionError.value = ''
  const result = await contactStore.addDoNotMessage({
    phone: payload.address,
    ...(payload.note ? { note: payload.note } : {})
  })
  if (!result.success) actionError.value = result.error || 'Failed to add the number'
}

const handleDnmRemove = async (id: number) => {
  actionError.value = ''
  const result = await contactStore.removeDoNotMessage(id)
  if (!result.success) actionError.value = result.error || 'Failed to remove the number'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">SMS Contact Lists</h1>
        <p class="text-gray-500 mt-1">Imported numbers for SMS campaigns, with consent on record</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addSmsContactList)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreate"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New List
      </button>
    </div>

    <ErrorState
      v-if="contactStore.listsError || actionError"
      :message="actionError || contactStore.listsError || ''"
      @retry="contactStore.fetchLists()"
    />
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Lists" :value="contactStore.summary?.lists ?? 0" icon="file" />
      <StatCard title="Numbers" :value="contactStore.summary?.contacts ?? 0" icon="users" />
      <StatCard title="Blocked" :value="contactStore.dnmSummary?.blocked ?? 0" icon="alert" color="red" />
      <StatCard title="Customers opted out" :value="contactStore.dnmSummary?.customers_opted_out ?? 0" icon="alert" />
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search by name or source..."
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
          {{ contactStore.listPagination.count }} lists
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="contactStore.lists"
      :loading="contactStore.listsLoading"
    >
      <template #name="{ row }">
        <p class="font-medium text-gray-900">{{ row.name }}</p>
      </template>
      <template #source="{ row }">
        <p class="text-gray-700 truncate max-w-[180px]">{{ row.source || '—' }}</p>
      </template>
      <template #contacts="{ row }">
        <p class="font-medium">{{ row.contact_count }}</p>
      </template>
      <template #consent="{ row }">
        <span
          class="px-2 py-0.5 text-xs font-medium rounded-full"
          :class="row.consent_confirmed ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
        >
          {{ row.consent_confirmed ? 'Confirmed' : 'Not recorded' }}
        </span>
      </template>
      <template #created="{ row }">
        {{ formatDateTime(row.created_at) }}
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openContacts(row, $event)"
          >
            Contacts
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeSmsContactList)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openAppend(row, $event)"
          >
            Add Contacts
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteSmsContactList)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete(row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="contactStore.listPagination.count > contactStore.listPagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!contactStore.listPagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="contactStore.setListPage(contactStore.listPagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ contactStore.listPagination.page }} of {{ Math.ceil(contactStore.listPagination.count / contactStore.listPagination.pageSize) }}
      </span>
      <button
        :disabled="!contactStore.listPagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="contactStore.setListPage(contactStore.listPagination.page + 1)"
      >
        Next
      </button>
    </div>

    <DoNotMessagePanel
      channel="sms"
      :entries="contactStore.doNotMessage"
      :loading="contactStore.dnmLoading"
      :error="contactStore.dnmError"
      :blocked-count="contactStore.dnmSummary?.blocked ?? null"
      :opted-out-count="contactStore.dnmSummary?.customers_opted_out ?? null"
      @add="handleDnmAdd"
      @remove="handleDnmRemove"
    />

    <ContactImportModal
      :show="importModal.open"
      channel="sms"
      :mode="importModal.mode"
      :list-name="importModal.list?.name ?? ''"
      :report="importReport"
      :previewing="previewing"
      :submitting="importing"
      :error="importError"
      @close="closeImport"
      @preview="handlePreview"
      @confirm="handleConfirm"
    />

    <ContactListDetailModal
      :show="showContacts"
      channel="sms"
      :list="contactStore.activeList"
      :contacts="contactStore.contacts"
      :loading="contactStore.contactsLoading"
      :error="contactStore.contactsError"
      :pagination="contactStore.contactsPagination"
      @close="showContacts = false"
      @search="handleContactSearch"
      @page="contactStore.setContactsPage($event)"
    />

    <ConfirmModal
      :show="!!deleteTarget"
      title="Delete Contact List"
      :message="deleteTarget ? `Delete the list “${deleteTarget.name}” and its contacts? This cannot be undone.` : ''"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDelete"
      @cancel="deleteTarget = null"
    />
  </div>
</template>
