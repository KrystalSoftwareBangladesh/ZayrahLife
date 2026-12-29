<script setup lang="ts">
import FormModal from '@/components/admin/FormModal.vue'
import CmsPageView from '@/components/cms/CmsPageView.vue'
import type { CmsPreviewPage } from '@/api/types'

/**
 * Preview of a page revision: minted via `POST .../preview-token/`, rendered
 * from `GET /api/v1/cms/public/preview/{token}/`.
 */
defineProps<{
  show: boolean
  preview: CmsPreviewPage | null
  loading: boolean
  error: string
}>()

const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <FormModal :show="show" title="Page preview" size="xl" @close="emit('close')">
    <div class="space-y-4">
      <p v-if="error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">{{ error }}</p>
      <div v-if="loading" class="text-sm text-gray-500">Building the preview…</div>
      <CmsPageView
        v-else-if="preview"
        :title="preview.title"
        :sections="preview.sections"
        :show-section-names="true"
      />
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Close
      </button>
    </template>
  </FormModal>
</template>
