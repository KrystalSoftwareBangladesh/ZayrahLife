<script setup lang="ts">
import { ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { MessageChannel } from './marketingLabels'
import type { EmailContact, EmailContactList, SmsContact, SmsContactList } from '@/api/types'

export interface ContactListPagination {
  count: number
  page: number
  pageSize: number
  hasNext: boolean
  hasPrevious: boolean
}

/** Paginated contacts of one imported list, with a search box. */
const props = withDefaults(defineProps<{
  show: boolean
  channel: MessageChannel
  list: EmailContactList | SmsContactList | null
  contacts: Array<EmailContact | SmsContact>
  loading?: boolean
  error?: string | null
  pagination?: ContactListPagination
}>(), {
  loading: false,
  error: null,
  pagination: () => ({ count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false })
})

const emit = defineEmits<{
  close: []
  search: [term: string]
  page: [page: number]
}>()

const searchQuery = ref('')
let searchTimeout: number | null = null

watch(() => props.show, open => {
  if (open) searchQuery.value = ''
})

const handleSearch = () => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = window.setTimeout(() => emit('search', searchQuery.value.trim()), 400)
}

const addressOf = (contact: EmailContact | SmsContact): string =>
  props.channel === 'email' ? (contact as EmailContact).email : (contact as SmsContact).phone
</script>

<template>
  <FormModal
    :show="show"
    :title="list ? `Contacts — ${list.name}` : 'Contacts'"
    size="lg"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <div class="flex items-end gap-4">
        <div class="flex-1">
          <FormInput
            v-model="searchQuery"
            :placeholder="channel === 'email' ? 'Search addresses or names...' : 'Search numbers or names...'"
            @input="handleSearch"
          />
        </div>
        <p class="text-sm text-gray-500 pb-2">{{ pagination.count }} contacts</p>
      </div>

      <div v-if="error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
        {{ error }}
      </div>

      <div class="border border-gray-200 rounded-lg overflow-hidden">
        <table class="min-w-full divide-y divide-gray-200 text-sm">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                {{ channel === 'email' ? 'Address' : 'Number' }}
              </th>
              <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-if="loading">
              <td colspan="2" class="px-4 py-8 text-center text-gray-500">Loading...</td>
            </tr>
            <tr v-else-if="contacts.length === 0">
              <td colspan="2" class="px-4 py-8 text-center text-gray-500">No contacts in this list.</td>
            </tr>
            <tr v-for="contact in contacts" v-else :key="contact.id">
              <td class="px-4 py-2 text-gray-900">{{ addressOf(contact) }}</td>
              <td class="px-4 py-2 text-gray-600">{{ contact.name || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="pagination.count > pagination.pageSize" class="flex justify-center gap-2">
        <button
          type="button"
          :disabled="!pagination.hasPrevious"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="emit('page', pagination.page - 1)"
        >
          Previous
        </button>
        <span class="px-3 py-1">
          Page {{ pagination.page }} of {{ Math.ceil(pagination.count / pagination.pageSize) }}
        </span>
        <button
          type="button"
          :disabled="!pagination.hasNext"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="emit('page', pagination.page + 1)"
        >
          Next
        </button>
      </div>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
        @click="emit('close')"
      >
        Close
      </button>
    </template>
  </FormModal>
</template>
