<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ImportReportPanel from './ImportReportPanel.vue'
import type { MessageChannel } from './marketingLabels'
import type { EmailContactImportReport, SmsContactImportReport } from '@/api/types'

export interface ContactImportPayload {
  name?: string
  source?: string
  text?: string
  file?: File
  consent_confirmed: boolean
  add_leading_zero?: boolean
}

/**
 * The shared import flow for email and SMS contact lists: paste text or pick a
 * CSV/.xlsx file, preview what it would do, confirm with consent, then import.
 * Creating a list imports its first batch in the same call.
 */
const props = withDefaults(defineProps<{
  show: boolean
  channel: MessageChannel
  /** `create` makes a new list and imports its first batch; `append` adds to `listName`. */
  mode: 'create' | 'append'
  listName?: string
  /** The report of the last preview; the confirm stays disabled until it exists. */
  report?: EmailContactImportReport | SmsContactImportReport | null
  previewing?: boolean
  submitting?: boolean
  error?: string | null
}>(), {
  listName: '',
  report: null,
  previewing: false,
  submitting: false,
  error: null
})

const emit = defineEmits<{
  close: []
  preview: [payload: ContactImportPayload]
  confirm: [payload: ContactImportPayload]
}>()

const form = reactive({
  name: '',
  source: '',
  sourceKind: 'text' as 'text' | 'file',
  text: '',
  addLeadingZero: false,
  consentConfirmed: false
})
const file = ref<File | null>(null)
const formError = ref('')

/**
 * The report only describes what was previewed: editing the source after a
 * preview invalidates it, so the confirm asks for a fresh preview first.
 */
const dirty = ref(true)
watch(
  () => [form.name, form.source, form.sourceKind, form.text, form.addLeadingZero, file.value],
  () => {
    dirty.value = true
  }
)

watch(() => props.show, open => {
  if (!open) return
  form.name = ''
  form.source = ''
  form.sourceKind = 'text'
  form.text = ''
  form.addLeadingZero = false
  form.consentConfirmed = false
  file.value = null
  formError.value = ''
  dirty.value = true
})

const isSms = () => props.channel === 'sms'

function buildPayload(): ContactImportPayload | null {
  formError.value = ''
  if (props.mode === 'create' && !form.name.trim()) {
    formError.value = 'The list needs a name.'
    return null
  }
  if (form.sourceKind === 'file') {
    if (!file.value) {
      formError.value = 'Choose a CSV or .xlsx file to import.'
      return null
    }
  } else if (!form.text.trim()) {
    formError.value = `Paste some ${isSms() ? 'phone numbers' : 'email addresses'} to import.`
    return null
  }

  const payload: ContactImportPayload = { consent_confirmed: form.consentConfirmed }
  if (props.mode === 'create') {
    payload.name = form.name.trim()
    payload.source = form.source.trim()
  } else if (isSms()) {
    payload.source = form.source.trim()
  }
  if (form.sourceKind === 'file') {
    payload.file = file.value ?? undefined
  } else {
    payload.text = form.text
  }
  if (isSms()) payload.add_leading_zero = form.addLeadingZero
  return payload
}

const handleFile = (event: Event) => {
  const target = event.target as HTMLInputElement
  file.value = target.files?.[0] ?? null
}

const preview = () => {
  const payload = buildPayload()
  if (!payload) return
  dirty.value = false
  emit('preview', payload)
}

const confirm = () => {
  const payload = buildPayload()
  if (!payload) return
  if (dirty.value || !props.report) {
    formError.value = 'Preview the import again before importing.'
    return
  }
  if (!form.consentConfirmed) {
    formError.value = 'Confirm the contacts consented before importing.'
    return
  }
  emit('confirm', payload)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="mode === 'create' ? 'New Contact List' : `Add Contacts — ${listName}`"
    size="lg"
    @close="emit('close')"
    @submit="confirm"
  >
    <div class="space-y-4">
      <template v-if="mode === 'create'">
        <FormInput v-model="form.name" label="List name" placeholder="e.g. Fair sign-up sheet" />
        <FormInput
          v-model="form.source"
          label="Source (optional)"
          :placeholder="isSms() ? 'Where these numbers came from' : 'Where these addresses came from'"
        />
      </template>

      <FormInput
        v-else-if="isSms()"
        v-model="form.source"
        label="Consent source (optional)"
        placeholder="Recorded as the consent source of the added contacts"
      />

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">
          {{ isSms() ? 'Phone numbers' : 'Email addresses' }}
        </label>
        <div class="flex gap-4 mb-2 text-sm text-gray-700">
          <label class="flex items-center gap-1.5">
            <input
              v-model="form.sourceKind"
              type="radio"
              value="text"
              class="border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Paste text
          </label>
          <label class="flex items-center gap-1.5">
            <input
              v-model="form.sourceKind"
              type="radio"
              value="file"
              class="border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Upload CSV / .xlsx
          </label>
        </div>

        <textarea
          v-if="form.sourceKind === 'text'"
          v-model="form.text"
          rows="5"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          :placeholder="isSms()
            ? 'One number per line, or CSV with a phone, name header row'
            : 'One address per line, or CSV with an email, name header row'"
        ></textarea>
        <input
          v-else
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          class="block w-full text-sm text-gray-700"
          @change="handleFile"
        />
        <p class="mt-1 text-xs text-gray-500">
          The header row is optional
          ({{ isSms() ? 'phone, name' : 'email, name' }}).
        </p>
      </div>

      <label v-if="isSms()" class="flex items-center gap-2 text-sm text-gray-700">
        <input
          v-model="form.addLeadingZero"
          type="checkbox"
          class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
        Retry invalid numbers with the leading 0 a spreadsheet may have removed
      </label>

      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="previewing"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-60"
          @click="preview"
        >
          {{ previewing ? 'Previewing...' : 'Preview Import' }}
        </button>
        <p class="text-xs text-gray-500">Preview before appending is required — nothing is saved by the preview.</p>
      </div>

      <ImportReportPanel :report="report" />

      <label class="flex items-start gap-2 text-sm text-gray-700">
        <input
          v-model="form.consentConfirmed"
          type="checkbox"
          class="mt-0.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
        <span>
          I confirm these contacts consented to receive promotional
          {{ isSms() ? 'SMS' : 'email' }}.
        </span>
      </label>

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
        :disabled="submitting || previewing || !report || dirty || !form.consentConfirmed"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
      >
        {{ submitting ? 'Importing...' : (mode === 'create' ? 'Create List & Import' : 'Import') }}
      </button>
    </template>
  </FormModal>
</template>
