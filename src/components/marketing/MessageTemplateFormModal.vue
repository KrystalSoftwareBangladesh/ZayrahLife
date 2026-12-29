<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { MessageChannel } from './marketingLabels'
import type { EmailTemplate, SmsTemplate } from '@/api/types'

export interface MessageTemplatePayload {
  name: string
  subject?: string
  body: string
}

/** Create/edit form shared by the email and SMS template screens. */
const props = withDefaults(defineProps<{
  show: boolean
  channel: MessageChannel
  /** null opens the create form; otherwise the edit form for this template. */
  template?: EmailTemplate | SmsTemplate | null
  submitting?: boolean
  error?: string | null
}>(), {
  template: null,
  submitting: false,
  error: null
})

const emit = defineEmits<{
  close: []
  submit: [payload: MessageTemplatePayload]
}>()

const form = reactive({
  name: '',
  subject: '',
  body: ''
})
const formError = ref('')

watch(() => props.show, open => {
  if (!open) return
  form.name = props.template?.name ?? ''
  form.subject = !props.template || 'subject' in props.template ? (props.template as EmailTemplate | null)?.subject ?? '' : ''
  form.body = props.template?.body ?? ''
  formError.value = ''
})

const submit = () => {
  formError.value = ''
  if (!form.name.trim()) {
    formError.value = 'The name cannot be empty.'
    return
  }
  if (!form.body.trim()) {
    formError.value = 'The body cannot be empty.'
    return
  }
  const payload: MessageTemplatePayload = {
    name: form.name.trim(),
    body: form.body
  }
  if (props.channel === 'email') {
    if (!form.subject.trim()) {
      formError.value = 'The subject cannot be empty.'
      return
    }
    payload.subject = form.subject.trim()
  }
  emit('submit', payload)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="template ? 'Edit Template' : 'New Template'"
    size="lg"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <FormInput v-model="form.name" label="Name" placeholder="e.g. Seasonal offer" />

      <FormInput
        v-if="channel === 'email'"
        v-model="form.subject"
        label="Subject"
        placeholder="Subject line (supports {{ first_name }} / {{ full_name }})"
      />

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Body</label>
        <textarea
          v-model="form.body"
          :rows="channel === 'email' ? 8 : 4"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          :placeholder="channel === 'email'
            ? 'Message body (supports {{ first_name }} / {{ full_name }})'
            : 'SMS text (supports {{ first_name }} / {{ full_name }})'"
        ></textarea>
        <p v-if="channel === 'sms'" class="mt-1 text-xs text-gray-500">
          Keep it short — the preview reports the characters, encoding and parts.
        </p>
      </div>

      <p v-if="formError || error" class="text-sm text-red-600">{{ formError || error }}</p>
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
        {{ submitting ? 'Saving...' : 'Save Template' }}
      </button>
    </template>
  </FormModal>
</template>
