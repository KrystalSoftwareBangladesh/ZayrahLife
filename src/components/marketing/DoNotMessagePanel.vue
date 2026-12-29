<script setup lang="ts">
import { formatDate } from '@/utils/format'
import { reactive, ref } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { MessageChannel } from './marketingLabels'
import type { EmailDoNotMessage, SmsDoNotMessage } from '@/api/types'

/**
 * The do-not-message list of one channel: add one address/number with a note,
 * and remove entries. Transactional messages are never affected.
 *
 * Add/remove buttons gate on the channel's verified do-not-message
 * permissions (issue #170) — the backend enforces the same codenames.
 */
const props = withDefaults(defineProps<{
  channel: MessageChannel
  entries: Array<EmailDoNotMessage | SmsDoNotMessage>
  loading?: boolean
  error?: string | null
  /** Blocked count and opted-out customers from the summary endpoint. */
  blockedCount?: number | null
  optedOutCount?: number | null
}>(), {
  loading: false,
  error: null,
  blockedCount: null,
  optedOutCount: null
})

const emit = defineEmits<{
  add: [payload: { address: string; note: string }]
  remove: [id: number]
}>()

const { can } = useAdminPermissions()
const addPermission = props.channel === 'email'
  ? ADMIN_PERMISSIONS.addEmailDoNotMessage
  : ADMIN_PERMISSIONS.addSmsDoNotMessage
const removePermission = props.channel === 'email'
  ? ADMIN_PERMISSIONS.deleteEmailDoNotMessage
  : ADMIN_PERMISSIONS.deleteSmsDoNotMessage

const form = reactive({
  address: '',
  note: ''
})
const formError = ref('')

const isEmail = () => props.channel === 'email'

const submit = () => {
  formError.value = ''
  if (!form.address.trim()) {
    formError.value = isEmail() ? 'Enter an email address.' : 'Enter a phone number.'
    return
  }
  emit('add', { address: form.address.trim(), note: form.note.trim() })
  form.address = ''
  form.note = ''
}

const addressOf = (entry: EmailDoNotMessage | SmsDoNotMessage): string =>
  isEmail() ? (entry as EmailDoNotMessage).email : (entry as SmsDoNotMessage).phone
</script>

<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-lg font-semibold text-gray-900">
          {{ isEmail() ? 'Do-not-email list' : 'Do-not-message list' }}
        </h2>
        <p class="text-sm text-gray-500">
          {{ isEmail() ? 'Addresses' : 'Numbers' }} that never get promotional
          {{ isEmail() ? 'email' : 'SMS' }}; transactional messages are unaffected.
        </p>
      </div>
      <div class="text-sm text-gray-600">
        <span v-if="blockedCount !== null" class="mr-3">{{ blockedCount }} blocked</span>
        <span v-if="optedOutCount !== null">{{ optedOutCount }} customers opted out</span>
      </div>
    </div>

    <form class="flex flex-wrap items-end gap-3" @submit.prevent="submit">
      <div class="flex-1 min-w-[180px]">
        <FormInput
          v-model="form.address"
          :label="isEmail() ? 'Email address' : 'Phone number'"
          :placeholder="isEmail() ? 'someone@example.com' : '01XXXXXXXXX'"
        />
      </div>
      <div class="flex-1 min-w-[180px]">
        <FormInput v-model="form.note" label="Note (optional)" placeholder="e.g. Requested by email" />
      </div>
      <button
        v-if="can(addPermission)"
        type="submit"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
      >
        Add
      </button>
    </form>

    <p v-if="formError || error" class="text-sm text-red-600">{{ formError || error }}</p>

    <div class="border border-gray-200 rounded-lg overflow-hidden">
      <table class="min-w-full divide-y divide-gray-200 text-sm">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
              {{ isEmail() ? 'Address' : 'Number' }}
            </th>
            <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Note</th>
            <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Added</th>
            <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-if="loading">
            <td colspan="4" class="px-4 py-8 text-center text-gray-500">Loading...</td>
          </tr>
          <tr v-else-if="entries.length === 0">
            <td colspan="4" class="px-4 py-8 text-center text-gray-500">
              Nothing on this list yet.
            </td>
          </tr>
          <tr v-for="entry in entries" v-else :key="entry.id">
            <td class="px-4 py-2 text-gray-900">{{ addressOf(entry) }}</td>
            <td class="px-4 py-2 text-gray-600">{{ entry.note || '—' }}</td>
            <td class="px-4 py-2 text-gray-600">
              {{ formatDate(entry.created_at, { fallback: '—' }) }}
            </td>
            <td class="px-4 py-2">
              <button
                v-if="can(removePermission)"
                type="button"
                class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
                @click="emit('remove', entry.id)"
              >
                Remove
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
