<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useAddressStore } from '@/stores/addresses'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import type { CustomerAddress, CustomerAddressCreateRequest } from '@/api/types'

interface AddressFormState {
  addressType: string
  firstName: string
  lastName: string
  phone: string
  address1: string
  address2: string
  city: string
  state: string
  postcode: string
  country: string
  shippingZone: number | null
}

const props = withDefaults(defineProps<{
  /** Existing address to edit; null for a new address. */
  address?: CustomerAddress | null
  addressType?: string
  /** Show the address-type select (profile); checkout fixes the type. */
  allowTypeChange?: boolean
  saving?: boolean
  error?: string
}>(), {
  address: null,
  addressType: 'SHIPPING',
  allowTypeChange: false,
  saving: false,
  error: ''
})

const emit = defineEmits<{
  submit: [payload: CustomerAddressCreateRequest]
  cancel: []
}>()

const addressStore = useAddressStore()
const errors = ref<Record<string, string>>({})

// issue #185: inline validation summary — listed, announced and focused after
// a failed submit, in addition to the per-field errors.
const summaryRef = ref<HTMLElement | null>(null)
const showSummary = ref(false)
const hasErrors = computed(() => Object.keys(errors.value).length > 0)

const fieldLabels: Record<string, string> = {
  firstName: 'First Name',
  lastName: 'Last Name',
  phone: 'Phone',
  postcode: 'Postcode',
  address1: 'Address Line 1',
  city: 'City',
  state: 'State / Division',
  shippingZone: 'Delivery Area'
}

const form = ref<AddressFormState>({
  addressType: props.addressType,
  firstName: '',
  lastName: '',
  phone: '',
  address1: '',
  address2: '',
  city: '',
  state: '',
  postcode: '',
  country: 'Bangladesh',
  shippingZone: null
})

const zones = computed(() => addressStore.zones)

const initForm = () => {
  const address = props.address
  form.value = {
    addressType: address?.address_type || props.addressType,
    firstName: address?.first_name || '',
    lastName: address?.last_name || '',
    phone: address?.phone || '',
    address1: address?.address_1 || '',
    address2: address?.address_2 || '',
    city: address?.city || '',
    state: address?.state || '',
    postcode: address?.postcode || '',
    country: address?.country || 'Bangladesh',
    shippingZone: address?.shipping_zone ?? null
  }
  errors.value = {}
  showSummary.value = false
}

watch(() => props.address, initForm, { immediate: true })

onMounted(() => {
  void addressStore.fetchZones()
})

const validate = () => {
  const next: Record<string, string> = {}
  const f = form.value

  if (!f.firstName.trim()) next.firstName = 'Required'
  if (!f.lastName.trim()) next.lastName = 'Required'
  if (!f.phone.trim()) next.phone = 'Required'
  if (!f.address1.trim()) next.address1 = 'Required'
  if (!f.city.trim()) next.city = 'Required'
  if (!f.state.trim()) next.state = 'Required'
  if (!f.postcode.trim()) next.postcode = 'Required'
  if (zones.value.length > 0 && !f.shippingZone) next.shippingZone = 'Required'

  errors.value = next
  return Object.keys(next).length === 0
}

const submit = async () => {
  if (!validate()) {
    showSummary.value = true
    await nextTick()
    summaryRef.value?.focus()
    return
  }
  showSummary.value = false

  const f = form.value
  emit('submit', {
    address_type: f.addressType,
    first_name: f.firstName.trim(),
    last_name: f.lastName.trim(),
    phone: f.phone.trim(),
    address_1: f.address1.trim(),
    address_2: f.address2.trim() || undefined,
    city: f.city.trim(),
    state: f.state.trim(),
    postcode: f.postcode.trim(),
    country: f.country.trim(),
    shipping_zone: f.shippingZone
  })
}
</script>

<template>
  <form class="grid grid-cols-1 md:grid-cols-2 gap-4" novalidate @submit.prevent="submit">
    <!-- issue #185: validation summary (focused and announced after submit) -->
    <div
      v-if="showSummary && hasErrors"
      ref="summaryRef"
      tabindex="-1"
      role="alert"
      class="md:col-span-2 rounded-lg border border-red-200 bg-red-50 p-4 focus:outline-none"
    >
      <p class="text-sm font-medium text-red-700">Please fix the following before saving:</p>
      <ul class="mt-2 list-disc list-inside space-y-1 text-sm text-red-600">
        <li v-for="(message, field) in errors" :key="field">
          {{ fieldLabels[field] || field }}: {{ message }}
        </li>
      </ul>
    </div>

    <div v-if="allowTypeChange">
      <label class="block text-sm font-medium text-gray-700 mb-1">Address Type</label>
      <select
        v-model="form.addressType"
        class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <option value="SHIPPING">Shipping</option>
        <option value="BILLING">Billing</option>
      </select>
    </div>

    <BaseInput v-model="form.firstName" label="First Name" required :error="errors.firstName" />
    <BaseInput v-model="form.lastName" label="Last Name" required :error="errors.lastName" />
    <BaseInput v-model="form.phone" label="Phone" type="tel" required :error="errors.phone" />
    <BaseInput v-model="form.postcode" label="Postcode" required :error="errors.postcode" />

    <div class="md:col-span-2">
      <BaseInput v-model="form.address1" label="Address Line 1" required :error="errors.address1" />
    </div>
    <div class="md:col-span-2">
      <BaseInput v-model="form.address2" label="Address Line 2 (optional)" />
    </div>

    <BaseInput v-model="form.city" label="City" required :error="errors.city" />
    <BaseInput v-model="form.state" label="State / Division" required :error="errors.state" />
    <BaseInput v-model="form.country" label="Country" required />

    <div v-if="zones.length > 0">
      <label class="block text-sm font-medium text-gray-700 mb-1">Delivery Area</label>
      <select
        v-model="form.shippingZone"
        class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
        :class="errors.shippingZone ? 'border-red-400' : ''"
      >
        <option :value="null" disabled>Select an area</option>
        <option v-for="zone in zones" :key="zone.id" :value="zone.id">
          {{ zone.name }}
        </option>
      </select>
      <p v-if="errors.shippingZone" class="mt-1 text-sm text-red-600">{{ errors.shippingZone }}</p>
    </div>

    <p v-if="error" class="md:col-span-2 text-sm text-red-600">{{ error }}</p>

    <div class="md:col-span-2 flex gap-3">
      <BaseButton type="submit" :loading="saving">
        {{ address ? 'Save Changes' : 'Save Address' }}
      </BaseButton>
      <BaseButton type="button" variant="ghost" @click="emit('cancel')">Cancel</BaseButton>
    </div>
  </form>
</template>
