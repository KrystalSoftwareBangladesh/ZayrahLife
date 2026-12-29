<script setup lang="ts">
import { formatDateTime as formatDateTimeValue } from '@/utils/format'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormInput from '@/components/admin/FormInput.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import MessageTemplateFormModal, { type MessageTemplatePayload } from '@/components/marketing/MessageTemplateFormModal.vue'
import MessageTemplatePreviewModal from '@/components/marketing/MessageTemplatePreviewModal.vue'
import { useSmsTemplateStore } from '@/stores/admin/smsTemplateStore'
import type { SmsTemplate, SmsTemplatePreview } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const templateStore = useSmsTemplateStore()
// Permission seam (issue #170). Preview is a POST the backend gates with
// `add_smstemplate`, so it shares the create permission.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const searchTimeout = ref<number | null>(null)

const showFormModal = ref(false)
const selectedTemplate = ref<SmsTemplate | null>(null)
const submitting = ref(false)
const formError = ref('')

const showPreviewModal = ref(false)
const previewTemplate = ref<SmsTemplate | null>(null)
const previewLoading = ref(false)
const previewError = ref('')
const previewResult = ref<SmsTemplatePreview | null>(null)

const deleteTarget = ref<SmsTemplate | null>(null)
const deleteRunning = ref(false)
const actionError = ref('')

const columns = [
  { key: 'name', label: 'Template', width: '200px' },
  { key: 'body', label: 'Message', width: '300px' },
  { key: 'size', label: 'Size', width: '150px' },
  { key: 'updated', label: 'Updated', width: '180px' },
  { key: 'actions', label: 'Actions', width: '220px' }
]

const deleteMessage = computed(() =>
  deleteTarget.value
    ? `Delete the template “${deleteTarget.value.name}”? This cannot be undone.`
    : ''
)

onMounted(() => {
  void templateStore.fetchTemplates()
})

onUnmounted(() => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
})

const applyFilters = () => {
  void templateStore.fetchTemplates({
    search: searchQuery.value.trim() || undefined,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value)

const clearFilters = () => {
  searchQuery.value = ''
  applyFilters()
}

const formatDateTime = (value: string | null) => formatDateTimeValue(value, { fallback: '-' })

const openCreateModal = () => {
  selectedTemplate.value = null
  formError.value = ''
  actionError.value = ''
  showFormModal.value = true
}

const openEditModal = (template: SmsTemplate, event?: Event) => {
  event?.stopPropagation()
  selectedTemplate.value = template
  formError.value = ''
  actionError.value = ''
  showFormModal.value = true
}

const handleFormSubmit = async (payload: MessageTemplatePayload) => {
  submitting.value = true
  formError.value = ''

  const result = selectedTemplate.value
    ? await templateStore.updateTemplate(selectedTemplate.value.id, payload)
    : await templateStore.createTemplate({ name: payload.name, body: payload.body })
  submitting.value = false

  if (result.success) {
    showFormModal.value = false
  } else {
    formError.value = result.error || 'Failed to save the template'
  }
}

const openPreview = async (template: SmsTemplate, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  previewResult.value = null
  previewError.value = ''
  previewTemplate.value = template
  showPreviewModal.value = true
  await renderPreview({ first_name: '', full_name: '' })
}

const renderPreview = async (sample: { first_name: string; full_name: string }) => {
  const target = previewTemplate.value ?? selectedTemplate.value
  if (!target) return
  previewLoading.value = true
  previewError.value = ''
  const result = await templateStore.previewTemplate({
    body: target.body,
    ...(sample.first_name ? { first_name: sample.first_name } : {}),
    ...(sample.full_name ? { full_name: sample.full_name } : {})
  })
  previewLoading.value = false
  if (result.success && result.result) {
    previewResult.value = result.result
  } else {
    previewResult.value = null
    previewError.value = result.error || 'Failed to preview the template'
  }
}

const requestDelete = (template: SmsTemplate, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  deleteTarget.value = template
}

const runDelete = async () => {
  if (!deleteTarget.value || deleteRunning.value) return
  deleteRunning.value = true
  const result = await templateStore.removeTemplate(deleteTarget.value.id)
  deleteRunning.value = false
  deleteTarget.value = null
  if (!result.success) actionError.value = result.error || 'Failed to delete the template'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">SMS Templates</h1>
        <p class="text-gray-500 mt-1">Reusable messages for SMS campaigns — with their size</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addSmsTemplate)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreateModal"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Template
      </button>
    </div>

    <ErrorState
      v-if="templateStore.error || actionError"
      :message="actionError || templateStore.error || ''"
      @retry="templateStore.fetchTemplates()"
    />

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search templates..."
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
          {{ templateStore.pagination.count }} templates
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="templateStore.templates"
      :loading="templateStore.loading"
    >
      <template #name="{ row }">
        <p class="font-medium text-gray-900">{{ row.name }}</p>
      </template>
      <template #body="{ row }">
        <p class="truncate max-w-[300px] text-gray-700">{{ row.body }}</p>
      </template>
      <template #size="{ row }">
        <div class="text-xs">
          <p class="font-medium">{{ row.size.characters }} characters</p>
          <p class="text-gray-500">{{ row.size.encoding }} · {{ row.size.parts }} part(s)</p>
        </div>
      </template>
      <template #updated="{ row }">
        {{ formatDateTime(row.updated_at) }}
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.addSmsTemplate)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openPreview(row, $event)"
          >
            Preview
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeSmsTemplate)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEditModal(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteSmsTemplate)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete(row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="templateStore.pagination.count > templateStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!templateStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="templateStore.setPage(templateStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ templateStore.pagination.page }} of {{ Math.ceil(templateStore.pagination.count / templateStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!templateStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="templateStore.setPage(templateStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <MessageTemplateFormModal
      :show="showFormModal"
      channel="sms"
      :template="selectedTemplate"
      :submitting="submitting"
      :error="formError"
      @close="showFormModal = false"
      @submit="handleFormSubmit"
    />

    <MessageTemplatePreviewModal
      :show="showPreviewModal"
      channel="sms"
      :preview="previewResult"
      :loading="previewLoading"
      :error="previewError"
      @close="showPreviewModal = false"
      @render="renderPreview($event)"
    />

    <ConfirmModal
      :show="!!deleteTarget"
      title="Delete Template"
      :message="deleteMessage"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDelete"
      @cancel="deleteTarget = null"
    />
  </div>
</template>
