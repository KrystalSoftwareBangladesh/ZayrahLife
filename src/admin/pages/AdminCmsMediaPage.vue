<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatCard from '@/components/admin/StatCard.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import CmsMediaUploadModal, { type CmsMediaSubmitPayload } from '@/components/cms/CmsMediaUploadModal.vue'
import { formatFileSize, useAdminCmsMediaStore } from '@/stores/admin/cmsMediaStore'
import type { CmsDocumentListRow, CmsImageListRow } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const mediaStore = useAdminCmsMediaStore()
// Permission seam (issue #170): every CMS media op needs manage_cms_media.
const { can } = useAdminPermissions()

const tab = ref<'images' | 'documents'>('images')
const uploadKind = computed(() => (tab.value === 'images' ? 'image' : 'document'))

const showUpload = ref(false)
const uploadItem = ref<{ id: number; title: string; alt_text?: string } | null>(null)
const submitting = ref(false)
const formError = ref('')

const confirmDelete = ref<{ kind: 'image' | 'document'; id: number; title: string } | null>(null)
const confirmRunning = ref(false)
const actionError = ref('')

const imageColumns = [
  { key: 'preview', label: 'Preview', width: '110px' },
  { key: 'title', label: 'Title', width: '220px' },
  { key: 'dimensions', label: 'Dimensions', width: '120px' },
  { key: 'created', label: 'Uploaded', width: '170px' },
  { key: 'actions', label: 'Actions', width: '170px' }
]

const documentColumns = [
  { key: 'title', label: 'Title', width: '240px' },
  { key: 'file', label: 'File', width: '260px' },
  { key: 'created', label: 'Uploaded', width: '170px' },
  { key: 'actions', label: 'Actions', width: '170px' }
]

const configHint = computed(() => {
  const config = mediaStore.config
  if (!config) return ''
  const imageExts = Array.isArray(config.allowed_image_extensions)
    ? config.allowed_image_extensions.map(entry => `.${String(entry)}`).join(', ')
    : ''
  return `Images up to ${formatFileSize(config.max_image_upload_size)}${imageExts ? ` (${imageExts})` : ''} · documents up to ${formatFileSize(config.max_document_upload_size)}`
})

onMounted(() => {
  void mediaStore.fetchConfig()
  void mediaStore.fetchImages()
  void mediaStore.fetchDocuments()
})

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

const fileNameOf = (url: string): string => decodeURIComponent(url.split('/').filter(Boolean).pop() ?? url)

const openUpload = () => {
  uploadItem.value = null
  formError.value = ''
  actionError.value = ''
  showUpload.value = true
}

const openEdit = (item: CmsImageListRow | CmsDocumentListRow, event?: Event) => {
  event?.stopPropagation()
  formError.value = ''
  actionError.value = ''
  uploadItem.value = {
    id: item.id,
    title: item.title,
    alt_text: 'alt_text' in item ? item.alt_text : undefined
  }
  showUpload.value = true
}

const handleSubmit = async (payload: CmsMediaSubmitPayload) => {
  submitting.value = true
  formError.value = ''
  const isImage = tab.value === 'images'

  if (uploadItem.value) {
    const result = isImage
      ? await mediaStore.updateImage(uploadItem.value.id, {
          title: payload.title,
          alt_text: payload.alt_text,
          image: payload.file ?? undefined
        })
      : await mediaStore.updateDocument(uploadItem.value.id, {
          title: payload.title,
          file: payload.file ?? undefined
        })
    submitting.value = false
    if (result.success) {
      showUpload.value = false
    } else {
      formError.value = result.error || 'Failed to save'
    }
    return
  }

  const result = isImage
    ? await mediaStore.createImage({
        image: payload.file as File,
        title: payload.title,
        alt_text: payload.alt_text
      })
    : await mediaStore.createDocument({ file: payload.file as File, title: payload.title })
  submitting.value = false
  if (result.success) {
    showUpload.value = false
  } else {
    formError.value = result.error || 'Failed to upload'
  }
}

const requestDelete = (kind: 'image' | 'document', item: CmsImageListRow | CmsDocumentListRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmDelete.value = { kind, id: item.id, title: item.title }
}

const runDelete = async () => {
  const target = confirmDelete.value
  if (!target) return
  confirmRunning.value = true
  const result = target.kind === 'image' ? await mediaStore.removeImage(target.id) : await mediaStore.removeDocument(target.id)
  confirmRunning.value = false
  confirmDelete.value = null
  if (!result.success) actionError.value = result.error || 'Failed to delete the file'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">CMS Media</h1>
        <p class="text-gray-500 mt-1">Images and documents used by content pages</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.manageCmsMedia)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openUpload"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Upload {{ tab === 'images' ? 'image' : 'document' }}
      </button>
    </div>

    <ErrorState
      v-if="mediaStore.error || actionError"
      :message="actionError || mediaStore.error || ''"
      @retry="mediaStore.fetchImages()"
    />

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <StatCard title="Images" :value="mediaStore.pagination.images.count" icon="file" color="primary" />
      <StatCard title="Documents" :value="mediaStore.pagination.documents.count" icon="file" color="blue" />
    </div>

    <div class="flex items-center gap-2">
      <button
        class="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
        :class="tab === 'images' ? 'bg-primary-600 text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'"
        @click="tab = 'images'"
      >
        Images
      </button>
      <button
        class="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
        :class="tab === 'documents' ? 'bg-primary-600 text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'"
        @click="tab = 'documents'"
      >
        Documents
      </button>
      <p v-if="configHint" class="text-xs text-gray-500 ml-auto">{{ configHint }}</p>
    </div>

    <DataTable
      v-if="tab === 'images'"
      :columns="imageColumns"
      :data="mediaStore.images"
      :loading="mediaStore.loading"
    >
      <template #preview="{ row }">
        <img :src="row.image" :alt="row.alt_text || row.title" class="h-12 w-20 rounded object-cover bg-gray-100" />
      </template>
      <template #title="{ row }">
        <div>
          <p class="font-medium text-gray-900">{{ row.title || 'Untitled' }}</p>
          <p class="text-xs text-gray-500">{{ row.alt_text || 'No alt text' }}</p>
        </div>
      </template>
      <template #dimensions="{ row }">
        <span class="text-sm text-gray-700">{{ row.width }} × {{ row.height }}</span>
      </template>
      <template #created="{ row }">
        <span class="text-sm text-gray-700">{{ formatDateTime(row.created_at) }}</span>
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsMedia)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEdit(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsMedia)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete('image', row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <DataTable
      v-else
      :columns="documentColumns"
      :data="mediaStore.documents"
      :loading="mediaStore.loading"
    >
      <template #title="{ row }">
        <p class="font-medium text-gray-900">{{ row.title || 'Untitled' }}</p>
      </template>
      <template #file="{ row }">
        <a :href="row.file" target="_blank" rel="noopener" class="text-sm text-primary-700 hover:underline">
          {{ fileNameOf(row.file) }}
        </a>
      </template>
      <template #created="{ row }">
        <span class="text-sm text-gray-700">{{ formatDateTime(row.created_at) }}</span>
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsMedia)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEdit(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsMedia)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete('document', row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <CmsMediaUploadModal
      :show="showUpload"
      :kind="uploadKind"
      :item="uploadItem"
      :config="mediaStore.config"
      :submitting="submitting"
      :error="formError"
      @close="showUpload = false"
      @submit="handleSubmit"
    />

    <ConfirmModal
      :show="!!confirmDelete"
      title="Delete Media"
      :message="`Delete '${confirmDelete?.title ?? ''}' permanently? In use, the API refuses the delete and the reason is shown.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDelete"
      @cancel="confirmDelete = null"
    />
  </div>
</template>
