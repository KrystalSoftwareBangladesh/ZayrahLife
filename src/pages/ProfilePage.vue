<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useAddressStore } from '@/stores/addresses'
import { useContactVerification } from '@/composables/useContactVerification'
import { usersApi } from '@/api/users'
import type { UpdateSelfProfileRequest, CustomerAddress, CustomerAddressCreateRequest } from '@/api/types'
import AddressForm from '@/components/account/AddressForm.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import BaseModal from '@/components/common/BaseModal.vue'
import { formatApiError } from '@/utils/apiErrors'

const router = useRouter()
const authStore = useAuthStore()
const addressStore = useAddressStore()

const isLoggedIn = computed(() => authStore.isAuthenticated)
const user = computed(() => authStore.user)

const isEditing = ref(false)
const isSaving = ref(false)
const saveError = ref('')

const addressFormOpen = ref(false)
const editingAddress = ref<CustomerAddress | null>(null)
const addressTypeForCreate = ref('SHIPPING')
const addressSaving = ref(false)
const addressError = ref('')

const shippingAddresses = computed(() => addressStore.shippingAddresses)
const billingAddresses = computed(() => addressStore.billingAddresses)

const {
  emailStatus,
  emailLoading,
  emailSending,
  emailError,
  emailSuccess,
  emailVerified,
  phoneStatus,
  phoneLoading,
  phoneSending,
  phoneConfirming,
  phoneError,
  phoneSuccess,
  phoneVerified,
  codeFormOpen,
  code,
  codeError,
  smsPreferences,
  smsLoading,
  smsSaving,
  smsError,
  smsSuccess,
  smsChangedByLabel,
  smsOptIn,
  load: loadContactVerification,
  refreshStatuses: refreshContactStatuses,
  sendEmailVerification,
  sendPhoneCode,
  openCodeForm,
  closeCodeForm,
  confirmPhoneCode
} = useContactVerification()

const onVisibilityChange = () => {
  if (document.visibilityState === 'visible' && authStore.isAuthenticated) {
    void refreshContactStatuses()
  }
}

onMounted(() => {
  if (authStore.isAuthenticated) {
    void addressStore.fetchAddresses()
    void loadContactVerification()
  }
  // Verification (especially the email link) happens outside this page; a
  // refetch on return keeps the status cards in sync with the backend.
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

const profileForm = ref({
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  phone: ''
})

// The verification API is the source of truth for what the account already
// has; PATCH /users/me/ accepts email/phone only while each one is unset, so
// the fields below are editable exactly while these are empty.
const emailOnFile = computed(() => user.value?.email || emailStatus.value?.email || '')
const phoneOnFile = computed(() => phoneStatus.value?.phone || '')

const initForm = () => {
  profileForm.value = {
    firstName: user.value?.firstName || '',
    middleName: user.value?.middleName || '',
    lastName: user.value?.lastName || '',
    email: emailOnFile.value,
    phone: phoneOnFile.value
  }
}

watch(user, initForm, { immediate: true })
watch(phoneStatus, () => {
  if (!isEditing.value) profileForm.value.phone = phoneOnFile.value
})

const startEditing = () => {
  initForm()
  saveError.value = ''
  isEditing.value = true
}

const cancelEditing = () => {
  isEditing.value = false
  saveError.value = ''
}

const saveProfile = async () => {
  saveError.value = ''
  isSaving.value = true

  const payload: UpdateSelfProfileRequest = {
    first_name: profileForm.value.firstName.trim() || null,
    middle_name: profileForm.value.middleName.trim() || null,
    last_name: profileForm.value.lastName.trim() || null
  }

  // The backend accepts email/phone only while the account has none — mirror
  // that rule here so a set value is never sent back as a change.
  if (!emailOnFile.value && profileForm.value.email.trim()) {
    payload.email = profileForm.value.email.trim()
  }
  if (!phoneOnFile.value && profileForm.value.phone.trim()) {
    payload.phone = profileForm.value.phone.trim()
  }

  const result = await authStore.updateProfile(payload)
  isSaving.value = false

  if (result.success) {
    isEditing.value = false
    // The verification cards must show the new address and its "not
    // verified" state right away.
    void refreshContactStatuses()
  } else {
    saveError.value = result.error || 'Failed to update profile'
  }
}

const logout = async () => {
  await authStore.logout()
  router.push({ name: 'home' })
}

const startAddAddress = (type: string) => {
  editingAddress.value = null
  addressTypeForCreate.value = type
  addressError.value = ''
  addressFormOpen.value = true
}

const startEditAddress = (address: CustomerAddress) => {
  editingAddress.value = address
  addressError.value = ''
  addressFormOpen.value = true
}

const cancelAddressForm = () => {
  addressFormOpen.value = false
  editingAddress.value = null
  addressError.value = ''
}

const saveAddress = async (payload: CustomerAddressCreateRequest) => {
  addressSaving.value = true
  addressError.value = ''

  const result = editingAddress.value
    ? await addressStore.updateAddress(editingAddress.value.id, payload)
    : await addressStore.addAddress(payload)

  addressSaving.value = false

  if (result.success) {
    cancelAddressForm()
  } else {
    addressError.value = result.error || 'Failed to save the address'
  }
}

const formatAddressLine = (address: CustomerAddress) => {
  return [address.address_1, address.address_2].filter(Boolean).join(', ')
}

const formatAddressLocality = (address: CustomerAddress) => {
  return [address.city, address.state, address.postcode].filter(Boolean).join(', ')
}

const formatPreferenceDate = (value: string | null) => {
  return value
    ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : ''
}

// ── Change password (self-service) ──────────────────────────────

const passwordModalOpen = ref(false)
const passwordSaving = ref(false)
const passwordError = ref('')
const passwordSuccess = ref('')
const passwordForm = ref({ oldPassword: '', newPassword: '', confirmPassword: '' })
const passwordFieldErrors = ref<{ oldPassword?: string; newPassword?: string; confirmPassword?: string }>({})

const resetPasswordForm = () => {
  passwordForm.value = { oldPassword: '', newPassword: '', confirmPassword: '' }
  passwordFieldErrors.value = {}
  passwordError.value = ''
}

const openPasswordModal = () => {
  resetPasswordForm()
  passwordSuccess.value = ''
  passwordModalOpen.value = true
}

const closePasswordModal = () => {
  passwordModalOpen.value = false
  resetPasswordForm()
}

const validatePasswordForm = () => {
  const errors: typeof passwordFieldErrors.value = {}
  const { oldPassword, newPassword, confirmPassword } = passwordForm.value

  if (!oldPassword.trim()) errors.oldPassword = 'Enter your current password.'
  if (!newPassword) {
    errors.newPassword = 'Enter a new password.'
  } else if (newPassword.length < 6) {
    errors.newPassword = 'Password must be at least 6 characters'
  }
  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm the new password.'
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  passwordFieldErrors.value = errors
  return Object.keys(errors).length === 0
}

const submitPasswordChange = async () => {
  passwordError.value = ''
  passwordSuccess.value = ''
  if (!validatePasswordForm()) return

  passwordSaving.value = true
  try {
    await usersApi.changePassword({
      old_password: passwordForm.value.oldPassword,
      new_password: passwordForm.value.newPassword
    })
    closePasswordModal()
    passwordSuccess.value = 'Your password has been updated.'
  } catch (err) {
    passwordError.value = formatApiError(err, 'Failed to change the password')
  } finally {
    passwordSaving.value = false
  }
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <h1 class="text-3xl font-bold text-gray-900 mb-8">My Profile</h1>

    <div v-if="!isLoggedIn" class="text-center py-16 bg-white rounded-xl shadow-sm">
      <svg class="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
      <h2 class="text-xl font-semibold text-gray-900 mb-2">Please sign in</h2>
      <p class="text-gray-500 mb-6">Sign in to view and manage your profile</p>
      <RouterLink :to="{ name: 'login', query: { redirect: '/profile' } }">
        <BaseButton>Sign In</BaseButton>
      </RouterLink>
    </div>

    <div v-else class="space-y-6">
      <div class="bg-white rounded-xl shadow-sm overflow-hidden">
        <div class="p-6 bg-gradient-to-r from-primary-700 to-primary-800">
          <div class="flex items-center gap-4">
            <div class="w-20 h-20 rounded-full bg-gold-500 flex items-center justify-center text-primary-900 text-3xl font-bold">
              {{ user?.name?.charAt(0)?.toUpperCase() || 'U' }}
            </div>
            <div class="text-white">
              <h2 class="text-2xl font-bold">{{ user?.name }}</h2>
              <p class="text-primary-200">{{ user?.email || 'No email on file' }}</p>
              <p class="text-sm text-primary-300 mt-1">Username: {{ user?.username }}</p>
            </div>
          </div>
        </div>

        <div class="p-6">
          <div class="flex items-center justify-between mb-6">
            <h3 class="text-lg font-semibold text-gray-900">Profile Information</h3>
            <BaseButton v-if="!isEditing" variant="outline" size="sm" @click="startEditing">
              Edit Profile
            </BaseButton>
          </div>

          <form v-if="isEditing" @submit.prevent="saveProfile" class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <BaseInput
                v-model="profileForm.firstName"
                label="First Name"
                placeholder="Your first name"
                required
              />
              <BaseInput
                v-model="profileForm.middleName"
                label="Middle Name"
                placeholder="Your middle name"
              />
              <BaseInput
                v-model="profileForm.lastName"
                label="Last Name"
                placeholder="Your last name"
                required
              />
              <BaseInput
                v-model="profileForm.email"
                label="Email"
                type="email"
                placeholder="your@email.com"
                :disabled="!!emailOnFile"
              />
              <BaseInput
                v-model="profileForm.phone"
                label="Phone"
                type="tel"
                placeholder="Your phone number"
                :disabled="!!phoneOnFile"
              />
            </div>
            <p v-if="emailOnFile" class="text-sm text-gray-500">
              Email is set and cannot be changed here.
            </p>
            <p v-if="phoneOnFile" class="text-sm text-gray-500">
              Phone is set and cannot be changed here.
            </p>
            <p class="text-sm text-gray-500">
              Email and phone can each be set once, while the account has none.
            </p>
            <p v-if="saveError" class="text-sm text-red-600">{{ saveError }}</p>
            <div class="flex gap-3 pt-4">
              <BaseButton type="submit" :loading="isSaving">Save Changes</BaseButton>
              <BaseButton type="button" variant="ghost" @click="cancelEditing">Cancel</BaseButton>
            </div>
          </form>

          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p class="text-sm text-gray-500">Full Name</p>
              <p class="font-medium text-gray-900">{{ user?.name || '-' }}</p>
            </div>
            <div>
              <p class="text-sm text-gray-500">Email</p>
              <p class="font-medium text-gray-900">{{ emailOnFile || '-' }}</p>
            </div>
            <div>
              <p class="text-sm text-gray-500">Phone</p>
              <p class="font-medium text-gray-900">{{ phoneOnFile || '-' }}</p>
            </div>
            <div>
              <p class="text-sm text-gray-500">Username</p>
              <p class="font-medium text-gray-900">{{ user?.username || '-' }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">Email Verification</h3>
          <span
            v-if="emailStatus"
            class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
            :class="emailVerified ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'"
          >
            {{ emailVerified ? 'Verified' : 'Not verified' }}
          </span>
        </div>

        <div v-if="emailLoading && !emailStatus" class="text-gray-500">Loading verification status…</div>

        <template v-else-if="emailStatus">
          <p v-if="emailStatus.email" class="font-medium text-gray-900">{{ emailStatus.email }}</p>
          <p v-else class="text-gray-600">
            No email address is on file for this account.
            <span class="block text-sm text-gray-500 mt-1">
              Add one with Edit Profile above — email verification needs an address on file.
            </span>
          </p>

          <p v-if="emailVerified" class="mt-3 text-sm text-green-700">
            Your email address is verified.
          </p>

          <template v-else-if="emailStatus.email">
            <p class="mt-2 text-sm text-gray-500">
              Verification happens through a link sent to your email address.
            </p>
            <!-- BEGIN blog-account verify-email link (issue #107) -->
            <p class="mt-2 text-sm text-gray-500">
              Already have a verification link?
              <RouterLink :to="{ name: 'verify-email' }" class="text-primary-600 hover:text-primary-700 font-medium">
                Open the verification page
              </RouterLink>
            </p>
            <!-- END blog-account verify-email link -->
            <div class="mt-3">
              <BaseButton size="sm" :loading="emailSending" @click="sendEmailVerification">
                Send verification
              </BaseButton>
            </div>
          </template>

          <p v-if="emailSuccess" class="mt-3 text-sm text-green-700">{{ emailSuccess }}</p>
          <p v-if="emailError" class="mt-3 text-sm text-red-600">{{ emailError }}</p>
        </template>

        <p v-else-if="emailError" class="text-sm text-red-600">{{ emailError }}</p>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-gray-900">Phone Verification</h3>
          <span
            v-if="phoneStatus"
            class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
            :class="phoneVerified ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'"
          >
            {{ phoneVerified ? 'Verified' : 'Not verified' }}
          </span>
        </div>

        <div v-if="phoneLoading && !phoneStatus" class="text-gray-500">Loading verification status…</div>

        <template v-else-if="phoneStatus">
          <p v-if="phoneStatus.phone" class="font-medium text-gray-900">{{ phoneStatus.phone }}</p>
          <p v-else class="text-gray-600">
            No phone number is on file for this account.
            <span class="block text-sm text-gray-500 mt-1">
              Add one with Edit Profile above — verification codes can't be sent until the account has a phone number.
            </span>
          </p>

          <p v-if="phoneVerified" class="mt-3 text-sm text-green-700">
            Your phone number is verified.
          </p>

          <template v-else-if="phoneStatus.phone">
            <p class="mt-2 text-sm text-gray-500">
              We'll text a 6-digit code to the number above. It expires 10 minutes after it is sent.
            </p>
            <div class="mt-3 flex flex-wrap gap-3">
              <BaseButton size="sm" :loading="phoneSending" @click="sendPhoneCode">
                Send code
              </BaseButton>
              <BaseButton size="sm" variant="outline" @click="openCodeForm">
                Enter code
              </BaseButton>
            </div>

            <form v-if="codeFormOpen" class="mt-4 max-w-xs space-y-3" @submit.prevent="confirmPhoneCode">
              <BaseInput
                v-model="code"
                label="Verification code"
                placeholder="6-digit code"
                required
                :disabled="phoneConfirming"
                :error="codeError"
              />
              <div class="flex gap-3">
                <BaseButton type="submit" size="sm" :loading="phoneConfirming">Confirm code</BaseButton>
                <BaseButton type="button" size="sm" variant="ghost" @click="closeCodeForm">Cancel</BaseButton>
              </div>
            </form>
          </template>

          <p v-if="phoneSuccess" class="mt-3 text-sm text-green-700">{{ phoneSuccess }}</p>
          <p v-if="phoneError" class="mt-3 text-sm text-red-600">{{ phoneError }}</p>
        </template>

        <p v-else-if="phoneError" class="text-sm text-red-600">{{ phoneError }}</p>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <h3 class="text-lg font-semibold text-gray-900 mb-4">Communication Preferences</h3>

        <div v-if="smsLoading && !smsPreferences" class="text-gray-500">Loading your preference…</div>

        <template v-else-if="smsPreferences">
          <label class="flex items-start gap-3">
            <input
              v-model="smsOptIn"
              type="checkbox"
              class="mt-1 h-4 w-4 rounded border-gray-300 text-primary-700 focus:ring-primary-600"
              :disabled="smsSaving"
            />
            <span>
              <span class="font-medium text-gray-900">Send me promotional SMS messages</span>
              <span class="block text-sm text-gray-500 mt-1">
                Promotions and offers only. Order updates and verification codes are always sent.
              </span>
            </span>
          </label>

          <p v-if="smsPreferences.sms_marketing_changed_at" class="mt-3 text-xs text-gray-500">
            Last changed {{ formatPreferenceDate(smsPreferences.sms_marketing_changed_at) }}<template v-if="smsChangedByLabel"> by {{ smsChangedByLabel }}</template>.
          </p>

          <p v-if="smsSuccess" class="mt-3 text-sm text-green-700">{{ smsSuccess }}</p>
          <p v-if="smsError" class="mt-3 text-sm text-red-600">{{ smsError }}</p>
        </template>

        <p v-else-if="smsError" class="text-sm text-red-600">{{ smsError }}</p>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-lg font-semibold text-gray-900">Saved Addresses</h3>
          <BaseButton
            v-if="!addressFormOpen"
            variant="outline"
            size="sm"
            @click="startAddAddress('SHIPPING')"
          >
            Add Address
          </BaseButton>
        </div>

        <AddressForm
          v-if="addressFormOpen"
          class="mb-6"
          :address="editingAddress"
          :address-type="editingAddress ? editingAddress.address_type : addressTypeForCreate"
          allow-type-change
          :saving="addressSaving"
          :error="addressError"
          @submit="saveAddress"
          @cancel="cancelAddressForm"
        />

        <div v-if="addressStore.loading && shippingAddresses.length === 0 && billingAddresses.length === 0" class="text-gray-500">
          Loading addresses…
        </div>

        <div v-else-if="shippingAddresses.length === 0 && billingAddresses.length === 0" class="text-gray-500">
          No saved addresses yet. Add one for faster checkout.
        </div>

        <div v-else class="space-y-6">
          <div v-if="shippingAddresses.length > 0">
            <h4 class="text-sm font-semibold text-gray-500 uppercase mb-2">Shipping</h4>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                v-for="address in shippingAddresses"
                :key="address.id"
                class="p-4 border border-gray-200 rounded-lg"
              >
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <p class="font-medium text-gray-900">{{ address.first_name }} {{ address.last_name }}</p>
                    <p class="text-sm text-gray-600">{{ formatAddressLine(address) }}</p>
                    <p class="text-sm text-gray-600">{{ formatAddressLocality(address) }}</p>
                    <p class="text-sm text-gray-600">{{ address.country }}</p>
                    <p v-if="address.phone" class="text-sm text-gray-500">{{ address.phone }}</p>
                    <p v-if="address.shipping_zone_name" class="text-xs text-gray-500 mt-1">
                      Delivery area: {{ address.shipping_zone_name }}
                    </p>
                  </div>
                  <BaseButton variant="ghost" size="sm" @click="startEditAddress(address)">Edit</BaseButton>
                </div>
              </div>
            </div>
          </div>

          <div v-if="billingAddresses.length > 0">
            <h4 class="text-sm font-semibold text-gray-500 uppercase mb-2">Billing</h4>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                v-for="address in billingAddresses"
                :key="address.id"
                class="p-4 border border-gray-200 rounded-lg"
              >
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <p class="font-medium text-gray-900">{{ address.first_name }} {{ address.last_name }}</p>
                    <p class="text-sm text-gray-600">{{ formatAddressLine(address) }}</p>
                    <p class="text-sm text-gray-600">{{ formatAddressLocality(address) }}</p>
                    <p class="text-sm text-gray-600">{{ address.country }}</p>
                    <p v-if="address.phone" class="text-sm text-gray-500">{{ address.phone }}</p>
                  </div>
                  <BaseButton variant="ghost" size="sm" @click="startEditAddress(address)">Edit</BaseButton>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p class="mt-4 text-xs text-gray-500">
          Need an address removed? Update it instead — the API keeps addresses for order history.
        </p>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <h3 class="text-lg font-semibold text-gray-900 mb-4">Quick Links</h3>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <RouterLink
            to="/orders"
            class="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
          >
            <svg class="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002 2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <span class="font-medium text-gray-900">My Orders</span>
          </RouterLink>
          <RouterLink
            to="/cart"
            class="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
          >
            <svg class="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <span class="font-medium text-gray-900">Shopping Cart</span>
          </RouterLink>
          <RouterLink
            to="/products"
            class="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
          >
            <svg class="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span class="font-medium text-gray-900">Browse Products</span>
          </RouterLink>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <h3 class="text-lg font-semibold text-gray-900 mb-4">Account Actions</h3>
        <div class="flex flex-wrap items-center gap-3">
          <BaseButton variant="outline" @click="openPasswordModal">
            Change Password
          </BaseButton>
          <BaseButton variant="danger" @click="logout">
            Sign Out
          </BaseButton>
        </div>
        <p v-if="passwordSuccess" class="mt-4 text-sm text-green-700">{{ passwordSuccess }}</p>

        <BaseModal :show="passwordModalOpen" title="Change Password" @close="closePasswordModal">
          <form class="space-y-4" @submit.prevent="submitPasswordChange">
            <BaseInput
              v-model="passwordForm.oldPassword"
              type="password"
              label="Current Password"
              placeholder="Your current password"
              required
              :error="passwordFieldErrors.oldPassword || ''"
            />
            <BaseInput
              v-model="passwordForm.newPassword"
              type="password"
              label="New Password"
              placeholder="At least 6 characters"
              required
              :error="passwordFieldErrors.newPassword || ''"
            />
            <BaseInput
              v-model="passwordForm.confirmPassword"
              type="password"
              label="Confirm New Password"
              placeholder="Repeat the new password"
              required
              :error="passwordFieldErrors.confirmPassword || ''"
            />
            <p v-if="passwordError" class="text-sm text-red-600">{{ passwordError }}</p>
          </form>
          <template #footer>
            <div class="flex gap-3">
              <BaseButton :loading="passwordSaving" @click="submitPasswordChange">
                Update Password
              </BaseButton>
              <BaseButton variant="ghost" @click="closePasswordModal">Cancel</BaseButton>
            </div>
          </template>
        </BaseModal>
      </div>
    </div>
  </div>
</template>
