<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import { formatFileSize, normalizeExtensions, validateUpload } from '@/stores/admin/cmsMediaStore'
import type { CmsMediaConfig } from '@/api/types'

/** Image/document upload and rename; the file field is optional when editing. */
export interface CmsMediaSubmitPayload {
  title: string
  alt_text?: string
  file?: File | null
}

const props = defineProps<{
  show: boolean
  kind: 'image' | 'document'
  item: { id: number; title: string; alt_text?: string } | null
  config: CmsMediaConfig | null
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: CmsMediaSubmitPayload]
}>()

const form = reactive({ title: '', altText: '' })
const file = ref<File | null>(null)
const localError = ref('')

const isImage = computed(() => props.kind === 'image')

const allowedExtensions = computed(() =>
  normalizeExtensions(
    isImage.value ? props.config?.allowed_image_extensions : props.config?.allowed_document_extensions
  )
)

const accept = computed(() => (allowedExtensions.value.length ? allowedExtensions.value.map(entry => `.${entry}`).join(',') : undefined))

const maxUploadSize = computed(() => (isImage.value ? props.config?.max_image_upload_size : props.config?.max_document_upload_size))

watch(
  () => props.show,
  visible => {
    if (!visible) return
    localError.value = ''
    file.value = null
    form.title = props.item?.title ?? ''
    form.altText = props.item?.alt_text ?? ''
  }
)

const handleFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  file.value = input.files?.[0] ?? null
}

const handleSubmit = () => {
  if (!props.item && !file.value) {
    localError.value = `Choose a ${isImage.value ? 'image' : 'document'} to upload`
    return
  }
  if (file.value) {
    const problem = validateUpload(file.value, props.kind, props.config)
    if (problem) {
      localError.value = problem
      return
    }
  }
  localError.value = ''

  const payload: CmsMediaSubmitPayload = { title: form.title.trim() }
  if (isImage.value) payload.alt_text = form.altText.trim()
  if (file.value) payload.file = file.value
  emit('submit', payload)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="item ? (isImage ? 'Edit image' : 'Edit document') : (isImage ? 'Upload image' : 'Upload document')"
    @close="emit('close')"
    @submit="handleSubmit"
  >
    <div class="space-y-4">
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">
          {{ item ? 'Replace file (optional)' : 'File' }}
        </label>
        <input
          type="file"
          :accept="accept"
          class="w-full text-sm text-gray-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
          @change="handleFileChange"
        />
        <p v-if="maxUploadSize" class="mt-1 text-xs text-gray-500">
          Maximum size {{ formatFileSize(maxUploadSize) }}
          <template v-if="allowedExtensions.length > 0">
            — allowed: {{ allowedExtensions.map(entry => `.${entry}`).join(', ') }}
          </template>
        </p>
      </div>

      <FormInput v-model="form.title" label="Title" placeholder="Descriptive title" />
      <FormInput v-if="isImage" v-model="form.altText" label="Alt text" placeholder="Shown when the image cannot load" />

      <p v-if="localError" class="text-sm text-red-600">{{ localError }}</p>
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        :disabled="submitting"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
      >
        {{ submitting ? 'Saving…' : 'Save' }}
      </button>
    </template>
  </FormModal>
</template>
