<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import FormInput from '@/components/admin/FormInput.vue'
import type { CustomerProfileDetail } from '@/api/types'
import { useCustomerStore } from '@/stores/admin/customerStore'
import { ADMIN_PERMISSIONS, useAdminPermissions } from '@/composables/useAdminPermissions'

/**
 * Customer 360 account actions (issue #147): convert-to-staff, the
 * promotional-SMS opt-out toggle and the staff-only phone change. Each
 * action confirms first and refreshes the customer from the response.
 */

const props = defineProps<{
  customer: CustomerProfileDetail
}>()

const customerStore = useCustomerStore()
const { can } = useAdminPermissions()

/** Convert-to-staff is its own custom permission (verified in the schema). */
const CONVERT_TO_STAFF_PERMISSION = 'customer_api.convert_customer_to_staff'
/** Phone change needs the customer view + the change_customer_phone action perm. */
const CHANGE_PHONE_PERMISSIONS = ['customer_api.view_customerprofile', 'customer_api.change_customer_phone']

const canConvertToStaff = computed(() => can(CONVERT_TO_STAFF_PERMISSION))
const canChangePhone = computed(() => CHANGE_PHONE_PERMISSIONS.every(codename => can(codename)))
const canToggleSmsOptOut = computed(() => can(ADMIN_PERMISSIONS.changeCustomer))
const isStaffAccount = computed(() => {
  const role = (props.customer.role || '').toUpperCase()
  return role === 'STAFF' || role === 'OWNER'
})

const pendingAction = ref<'convert' | 'sms' | 'phone' | null>(null)
const showConvertConfirm = ref(false)
const showSmsConfirm = ref(false)
const showPhoneConfirm = ref(false)
const newPhone = ref('')
const phoneError = ref('')

function requestPhoneChange(): void {
  const trimmed = newPhone.value.trim()
  if (!trimmed) {
    phoneError.value = 'Enter the new phone number first.'
    return
  }
  phoneError.value = ''
  showPhoneConfirm.value = true
}

async function confirmConvert(): Promise<void> {
  showConvertConfirm.value = false
  if (pendingAction.value) return
  pendingAction.value = 'convert'
  await customerStore.convertCustomerToStaff(props.customer.id)
  pendingAction.value = null
}

async function confirmSmsToggle(): Promise<void> {
  showSmsConfirm.value = false
  if (pendingAction.value) return
  pendingAction.value = 'sms'
  await customerStore.toggleSmsOptOut(props.customer.id, !props.customer.sms_marketing_opt_out)
  pendingAction.value = null
}

async function confirmPhoneChange(): Promise<void> {
  showPhoneConfirm.value = false
  if (pendingAction.value) return
  pendingAction.value = 'phone'
  const changed = await customerStore.changeCustomerPhone(props.customer.id, newPhone.value.trim())
  if (changed) newPhone.value = ''
  pendingAction.value = null
}
</script>

<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <h3 class="text-lg font-semibold text-gray-900 mb-4">Account Actions</h3>

    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <div>
          <p class="text-sm font-medium text-gray-900">Promotional SMS</p>
          <p class="text-xs text-gray-500">
            {{ customer.sms_marketing_opt_out ? 'Opted out of promotional SMS.' : 'Receiving promotional SMS.' }}
          </p>
        </div>
        <button
          v-if="canToggleSmsOptOut"
          :disabled="pendingAction !== null"
          class="px-3 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-60 whitespace-nowrap"
          @click="showSmsConfirm = true"
        >
          {{ customer.sms_marketing_opt_out ? 'Opt Back In' : 'Opt Out' }}
        </button>
      </div>

      <div v-if="canChangePhone && !isStaffAccount" class="border-t border-gray-100 pt-4">
        <FormInput v-model="newPhone" label="Change Login Phone" placeholder="+8801712345678" :error="phoneError" />
        <button
          :disabled="pendingAction !== null"
          class="mt-2 w-full px-3 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-60"
          @click="requestPhoneChange"
        >
          {{ pendingAction === 'phone' ? 'Changing...' : 'Change Phone' }}
        </button>
        <p class="mt-1 text-xs text-gray-500">Replaces the login phone; the new number starts unverified.</p>
      </div>

      <div v-if="canConvertToStaff && !isStaffAccount" class="border-t border-gray-100 pt-4">
        <button
          :disabled="pendingAction !== null"
          class="w-full px-3 py-2 text-sm font-medium rounded-md border border-primary-200 text-primary-700 hover:bg-primary-50 disabled:opacity-60"
          @click="showConvertConfirm = true"
        >
          {{ pendingAction === 'convert' ? 'Converting...' : 'Convert to Staff' }}
        </button>
        <p class="mt-1 text-xs text-gray-500">Makes the account staff. Orders, cart and addresses are kept; this cannot be undone here.</p>
      </div>

      <p v-if="customerStore.error" class="text-xs text-red-600">{{ customerStore.error }}</p>
    </div>

    <ConfirmModal
      :show="showConvertConfirm"
      title="Convert Customer to Staff"
      :message="`Give ${customer.full_name} the staff role? This cannot be undone from here.`"
      confirm-text="Convert"
      variant="warning"
      @confirm="confirmConvert"
      @cancel="showConvertConfirm = false"
    />

    <ConfirmModal
      :show="showSmsConfirm"
      title="Promotional SMS"
      :message="customer.sms_marketing_opt_out
        ? `Resume promotional SMS to ${customer.full_name}?`
        : `Stop promotional SMS to ${customer.full_name}?`"
      :confirm-text="customer.sms_marketing_opt_out ? 'Opt Back In' : 'Opt Out'"
      variant="primary"
      @confirm="confirmSmsToggle"
      @cancel="showSmsConfirm = false"
    />

    <ConfirmModal
      :show="showPhoneConfirm"
      title="Change Login Phone"
      :message="`Replace ${customer.full_name}'s login phone with ${newPhone}? The new number starts unverified.`"
      confirm-text="Change Phone"
      variant="warning"
      @confirm="confirmPhoneChange"
      @cancel="showPhoneConfirm = false"
    />
  </div>
</template>
