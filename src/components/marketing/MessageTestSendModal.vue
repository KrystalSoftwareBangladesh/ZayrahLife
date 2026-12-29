<script setup lang="ts">
import { ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { MessageChannel } from './marketingLabels'

/** Test-send dialog shared by the email and SMS campaign screens. */
const props = withDefaults(defineProps<{
  show: boolean
  channel: MessageChannel
  submitting?: boolean
  error?: string | null
}>(), {
  submitting: false,
  error: null
})

const emit = defineEmits<{
  close: []
  submit: [address: string]
}>()

const address = ref('')
const formError = ref('')

watch(() => props.show, open => {
  if (open) {
    address.value = ''
    formError.value = ''
  }
})

const submit = () => {
  formError.value = ''
  if (!address.value.trim()) {
    formError.value = props.channel === 'email'
      ? 'Enter the address to send the test to.'
      : 'Enter the number to send the test to.'
    return
  }
  emit('submit', address.value.trim())
}
</script>

<template>
  <FormModal
    :show="show"
    title="Test Send"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-700">
        Sends the message, filled in with your own name, to one
        {{ channel === 'email' ? 'address' : 'number' }} so you can see it before
        the real send.
      </p>
      <FormInput
        v-model="address"
        :label="channel === 'email' ? 'Email address' : 'Phone number'"
        :placeholder="channel === 'email' ? 'you@example.com' : '01XXXXXXXXX'"
      />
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
        {{ submitting ? 'Sending...' : 'Send Test' }}
      </button>
    </template>
  </FormModal>
</template>
