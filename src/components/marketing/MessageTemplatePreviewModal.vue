<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { MessageChannel } from './marketingLabels'
import type { EmailTemplatePreview, SmsTemplatePreview } from '@/api/types'

/**
 * Renders a template for a sample customer and shows the result: the subject
 * and body for email, and the characters/encoding/parts for SMS. Nothing is
 * sent and nothing is saved.
 */
const props = withDefaults(defineProps<{
  show: boolean
  channel: MessageChannel
  preview?: EmailTemplatePreview | SmsTemplatePreview | null
  loading?: boolean
  error?: string | null
}>(), {
  preview: null,
  loading: false,
  error: null
})

const emit = defineEmits<{
  close: []
  render: [sample: { first_name: string; full_name: string }]
}>()

const sample = reactive({
  firstName: '',
  fullName: ''
})
const formError = ref('')

watch(() => props.show, open => {
  if (open) {
    sample.firstName = ''
    sample.fullName = ''
    formError.value = ''
  }
})

const isSms = props.channel === 'sms'

const smsPreview = (): SmsTemplatePreview | null =>
  isSms ? (props.preview as SmsTemplatePreview | null) : null
const emailPreview = (): EmailTemplatePreview | null =>
  !isSms ? (props.preview as EmailTemplatePreview | null) : null

const render = () => {
  formError.value = ''
  emit('render', {
    first_name: sample.firstName.trim(),
    full_name: sample.fullName.trim()
  })
}
</script>

<template>
  <FormModal
    :show="show"
    title="Template Preview"
    size="lg"
    @close="emit('close')"
    @submit="render"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-700">
        Renders the template with a sample customer (a missing name becomes
        "Customer"). Nothing is sent.
      </p>

      <div class="grid grid-cols-2 gap-4">
        <FormInput v-model="sample.firstName" label="Sample first name" placeholder="Rina" />
        <FormInput v-model="sample.fullName" label="Sample full name" placeholder="Rina Ahmed" />
      </div>

      <div v-if="loading" class="text-sm text-gray-500">Rendering...</div>

      <template v-if="!loading && preview">
        <template v-if="!isSms">
          <div class="p-4 bg-gray-50 rounded-lg space-y-2">
            <p class="text-sm text-gray-500">Subject</p>
            <p class="font-medium text-gray-900">{{ emailPreview()?.subject }}</p>
            <p class="text-sm text-gray-500">Body</p>
            <p class="text-gray-800 whitespace-pre-line">{{ emailPreview()?.body }}</p>
          </div>
        </template>
        <template v-else>
          <div class="p-4 bg-gray-50 rounded-lg space-y-2">
            <p class="text-sm text-gray-500">
              {{ smsPreview()?.characters }} characters · {{ smsPreview()?.encoding }} ·
              {{ smsPreview()?.parts }} part(s)
            </p>
            <p class="text-gray-800 whitespace-pre-line">{{ smsPreview()?.message }}</p>
          </div>
        </template>
      </template>

      <p v-if="formError || error" class="text-sm text-red-600">{{ formError || error }}</p>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Close
      </button>
      <button
        type="submit"
        :disabled="loading"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
      >
        {{ loading ? 'Rendering...' : 'Render Preview' }}
      </button>
    </template>
  </FormModal>
</template>
