<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'

/**
 * Send-now / schedule dialog shared by the email and SMS campaign screens.
 * Preview before sending is the flow this modal completes: it never renders
 * the message, it only asks when to start.
 */
const props = withDefaults(defineProps<{
  show: boolean
  campaignName?: string
  submitting?: boolean
  error?: string | null
}>(), {
  campaignName: '',
  submitting: false,
  error: null
})

const emit = defineEmits<{
  close: []
  /** `null` sends now; otherwise the ISO timestamp to schedule. */
  submit: [scheduledAt: string | null]
}>()

const form = reactive({
  mode: 'now' as 'now' | 'schedule',
  scheduledAt: ''
})
const formError = ref('')

watch(() => props.show, open => {
  if (open) {
    form.mode = 'now'
    form.scheduledAt = ''
    formError.value = ''
  }
})

const submit = () => {
  formError.value = ''
  if (form.mode === 'schedule') {
    if (!form.scheduledAt) {
      formError.value = 'Choose the date and time to schedule.'
      return
    }
    const at = new Date(form.scheduledAt)
    if (Number.isNaN(at.getTime())) {
      formError.value = 'The scheduled time is not a valid date.'
      return
    }
    emit('submit', at.toISOString())
    return
  }
  emit('submit', null)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="campaignName ? `Send — ${campaignName}` : 'Send Campaign'"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-700">
        The audience is fixed the moment the send starts (when it starts, for a
        scheduled one) and is then sent batch by batch.
      </p>

      <label class="flex items-center gap-2 text-sm text-gray-700">
        <input
          v-model="form.mode"
          type="radio"
          value="now"
          class="border-gray-300 text-primary-600 focus:ring-primary-500"
        />
        Send now
      </label>

      <label class="flex items-center gap-2 text-sm text-gray-700">
        <input
          v-model="form.mode"
          type="radio"
          value="schedule"
          class="border-gray-300 text-primary-600 focus:ring-primary-500"
        />
        Schedule for
      </label>

      <input
        v-if="form.mode === 'schedule'"
        v-model="form.scheduledAt"
        type="datetime-local"
        class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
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
        class="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-60"
      >
        {{ submitting ? 'Working...' : (form.mode === 'schedule' ? 'Schedule' : 'Send Now') }}
      </button>
    </template>
  </FormModal>
</template>
