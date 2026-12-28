<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import { MESSAGE_AUDIENCE_OPTIONS, SMS_SENDER_TYPE_OPTIONS, type MessageChannel, type MarketingOption } from './marketingLabels'
import type {
  EmailCampaign,
  MessageAudienceType,
  SmsCampaign
} from '@/api/types'

export interface CampaignFormPayload {
  name: string
  template: number | null
  subject?: string
  body?: string
  message?: string
  sender_type?: string
  audience_type: MessageAudienceType
  customers: number[]
  contact_lists: number[]
}

const props = withDefaults(defineProps<{
  show: boolean
  channel: MessageChannel
  /** null opens the create form; otherwise the edit form for this campaign. */
  campaign?: EmailCampaign | SmsCampaign | null
  /** Template rows; `subject`/`body` fill the text fields when one is chosen. */
  templateOptions?: Array<MarketingOption & { subject?: string; body?: string }>
  contactListOptions?: MarketingOption[]
  customerOptions?: MarketingOption[]
  submitting?: boolean
  error?: string | null
}>(), {
  campaign: null,
  templateOptions: () => [],
  contactListOptions: () => [],
  customerOptions: () => [],
  submitting: false,
  error: null
})

const emit = defineEmits<{
  close: []
  submit: [payload: CampaignFormPayload]
  'search-customers': [term: string]
}>()

const form = reactive({
  name: '',
  template: '',
  subject: '',
  body: '',
  message: '',
  senderType: 'MASKED',
  audienceType: 'ALL' as MessageAudienceType
})
const selectedCustomers = ref<number[]>([])
const selectedLists = ref<number[]>([])
const customerSearch = ref('')
const formError = ref('')
let customerSearchTimeout: number | null = null

const isSms = computed(() => props.channel === 'sms')
const isCreate = computed(() => props.campaign === null)
const title = computed(() =>
  props.campaign
    ? (isSms.value ? 'Edit SMS Campaign' : 'Edit Email Campaign')
    : (isSms.value ? 'New SMS Campaign' : 'New Email Campaign')
)
const senderOptions = SMS_SENDER_TYPE_OPTIONS

function resetForm(): void {
  formError.value = ''
  const campaign = props.campaign
  form.name = campaign?.name ?? ''
  form.template = campaign?.template ? String(campaign.template) : ''
  form.subject = !isSms.value ? (campaign as EmailCampaign | null)?.subject ?? '' : ''
  form.body = !isSms.value ? (campaign as EmailCampaign | null)?.body ?? '' : ''
  form.message = isSms.value ? (campaign as SmsCampaign | null)?.message ?? '' : ''
  form.senderType = isSms.value ? (campaign as SmsCampaign | null)?.sender_type ?? 'MASKED' : 'MASKED'
  form.audienceType = campaign?.audience_type ?? 'ALL'
  selectedCustomers.value = [...(campaign?.customers ?? [])]
  selectedLists.value = [...(campaign?.contact_lists ?? [])]
  customerSearch.value = ''
}

watch(() => props.show, open => {
  if (open) resetForm()
})

watch(() => form.template, templateId => {
  // Choosing a template fills the text fields, as the backend would when the
  // campaign is created without a subject/body of its own.
  if (!templateId) return
  const template = props.templateOptions.find(option => option.value === templateId)
  if (!template) return
  if (isSms.value) {
    if (template.body) form.message = template.body
    return
  }
  if (template.subject) form.subject = template.subject
  if (template.body) form.body = template.body
})

function toggle(id: number, target: 'customers' | 'lists'): void {
  const current = target === 'customers' ? selectedCustomers : selectedLists
  const index = current.value.indexOf(id)
  if (index >= 0) current.value.splice(index, 1)
  else current.value.push(id)
}

const handleCustomerSearch = () => {
  if (customerSearchTimeout) clearTimeout(customerSearchTimeout)
  customerSearchTimeout = window.setTimeout(() => {
    emit('search-customers', customerSearch.value.trim())
  }, 400)
}

const filteredCustomerOptions = computed(() => props.customerOptions)

const submit = () => {
  formError.value = ''
  if (!form.name.trim()) {
    formError.value = 'The name cannot be empty.'
    return
  }
  if (form.audienceType === 'SELECTED' && selectedCustomers.value.length === 0) {
    formError.value = 'Choose at least one customer.'
    return
  }
  if (form.audienceType === 'NONE' && selectedLists.value.length === 0) {
    formError.value = 'Choose at least one imported list.'
    return
  }

  const payload: CampaignFormPayload = {
    name: form.name.trim(),
    template: form.template ? Number(form.template) : null,
    audience_type: form.audienceType,
    customers: form.audienceType === 'SELECTED' ? [...selectedCustomers.value] : [],
    contact_lists: [...selectedLists.value]
  }
  if (isSms.value) {
    payload.message = form.message
    payload.sender_type = form.senderType
  } else {
    payload.subject = form.subject
    payload.body = form.body
  }
  emit('submit', payload)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="title"
    size="lg"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <FormInput
        v-model="form.name"
        label="Name"
        placeholder="e.g. Eid offer announcement"
      />

      <FormSelect
        v-model="form.template"
        label="Template (optional)"
        :options="templateOptions"
        placeholder="Write the message myself"
      />

      <template v-if="!isSms">
        <FormInput
          v-model="form.subject"
          label="Subject"
          placeholder="Subject line (supports {{ first_name }} / {{ full_name }})"
        />
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Body</label>
          <textarea
            v-model="form.body"
            rows="6"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="Message body (supports {{ first_name }} / {{ full_name }})"
          ></textarea>
        </div>
      </template>

      <template v-else>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Message</label>
          <textarea
            v-model="form.message"
            rows="4"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="SMS text (supports {{ first_name }} / {{ full_name }})"
          ></textarea>
        </div>
        <FormSelect
          v-model="form.senderType"
          label="Sender type"
          :options="senderOptions"
        />
      </template>

      <FormSelect
        v-model="form.audienceType"
        label="Audience"
        :options="MESSAGE_AUDIENCE_OPTIONS"
        placeholder="All customers"
      />

      <div v-if="form.audienceType === 'SELECTED'">
        <label class="block text-sm font-medium text-gray-700 mb-1">Customers</label>
        <FormInput
          v-model="customerSearch"
          placeholder="Search customers..."
          @input="handleCustomerSearch"
        />
        <div class="mt-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1">
          <label
            v-for="option in filteredCustomerOptions"
            :key="option.value"
            class="flex items-center gap-2 text-sm text-gray-700"
          >
            <input
              type="checkbox"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              :checked="selectedCustomers.includes(Number(option.value))"
              @change="toggle(Number(option.value), 'customers')"
            />
            {{ option.label }}
          </label>
          <p v-if="filteredCustomerOptions.length === 0" class="text-sm text-gray-500">
            No customers found.
          </p>
        </div>
        <p class="mt-1 text-xs text-gray-500">{{ selectedCustomers.length }} selected</p>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Imported contact lists</label>
        <div class="max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1">
          <label
            v-for="option in contactListOptions"
            :key="option.value"
            class="flex items-center gap-2 text-sm text-gray-700"
          >
            <input
              type="checkbox"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              :checked="selectedLists.includes(Number(option.value))"
              @change="toggle(Number(option.value), 'lists')"
            />
            {{ option.label }}
          </label>
          <p v-if="contactListOptions.length === 0" class="text-sm text-gray-500">
            No imported lists yet.
          </p>
        </div>
        <p class="mt-1 text-xs text-gray-500">{{ selectedLists.length }} selected</p>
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
        {{ submitting ? 'Saving...' : (isCreate ? 'Create Draft' : 'Save Changes') }}
      </button>
    </template>
  </FormModal>
</template>
