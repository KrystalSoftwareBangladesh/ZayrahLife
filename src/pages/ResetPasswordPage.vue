<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

function queryString(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : ''
  return typeof value === 'string' ? value : ''
}

// The emailed reset link carries the credentials in the query string
// (`?uid=...&token=...`; some backends name the uid `uidb64` — accept either).
const uid = computed(() => queryString(route.query.uid ?? route.query.uidb64))
const token = computed(() => queryString(route.query.token))
const linkMissing = computed(() => !uid.value || !token.value)

// Keep a guarded redirect alive across the reset round trip.
const redirectQuery = computed(() => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  return redirect.startsWith('/') ? { redirect } : {}
})

const form = ref({
  newPassword: '',
  confirmPassword: ''
})

const errors = ref<Record<string, string>>({})
const resetError = ref('')
const invalidLink = ref(false)
const success = ref(false)

const validate = (): boolean => {
  errors.value = {}

  if (!form.value.newPassword) {
    errors.value.newPassword = 'Password is required'
  } else if (form.value.newPassword.length < 6) {
    errors.value.newPassword = 'Password must be at least 6 characters'
  }

  if (!form.value.confirmPassword) {
    errors.value.confirmPassword = 'Please confirm your password'
  } else if (form.value.newPassword !== form.value.confirmPassword) {
    errors.value.confirmPassword = 'Passwords do not match'
  }

  return Object.keys(errors.value).length === 0
}

/** The backend rejects an unknown or expired reset token with a token/link error. */
function isInvalidTokenError(status: number | undefined, message: string | undefined): boolean {
  if (status !== undefined && [401, 403, 404, 410].includes(status)) return true
  return /token|link|expired/i.test(message ?? '')
}

const handleSubmit = async (): Promise<void> => {
  if (linkMissing.value || !validate()) return

  resetError.value = ''
  const result = await authStore.confirmPasswordReset({
    uid: uid.value,
    token: token.value,
    new_password: form.value.newPassword,
    confirm_new_password: form.value.confirmPassword
  })

  if (result.success) {
    success.value = true
  } else if (isInvalidTokenError(result.status, result.error)) {
    invalidLink.value = true
  } else {
    resetError.value = result.error || 'Failed to reset your password'
  }
}
</script>

<template>
  <div class="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12">
    <div class="w-full max-w-md">
      <div class="bg-white rounded-xl shadow-sm p-8">
        <!-- Missing or rejected uid/token: the link cannot be used. -->
        <template v-if="linkMissing || invalidLink">
          <div class="text-center">
            <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
              <svg class="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Invalid or Expired Link</h1>
            <p class="text-gray-500">
              This password reset link is invalid or has expired.
              Request a new one to choose a new password.
            </p>
          </div>

          <div class="mt-6">
            <BaseButton
              full-width
              size="lg"
              @click="router.push({ name: 'forgot-password', query: redirectQuery })"
            >
              Request New Link
            </BaseButton>
          </div>
        </template>

        <!-- Reset completed. -->
        <template v-else-if="success">
          <div class="text-center">
            <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-primary-100 mb-4">
              <svg class="h-6 w-6 text-primary-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Password Reset Successful</h1>
            <p class="text-gray-500">
              Your password has been changed. Sign in with your new password.
            </p>
          </div>

          <div class="mt-6">
            <BaseButton
              full-width
              size="lg"
              @click="router.push({ name: 'login', query: redirectQuery })"
            >
              Sign In
            </BaseButton>
          </div>
        </template>

        <!-- Choose a new password. -->
        <template v-else>
          <div class="text-center mb-8">
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Reset Password</h1>
            <p class="text-gray-500">Choose a new password for your account</p>
          </div>

          <form @submit.prevent="handleSubmit" class="space-y-6">
            <BaseInput
              v-model="form.newPassword"
              type="password"
              label="New Password"
              placeholder="At least 6 characters"
              :error="errors.newPassword"
              required
            />

            <BaseInput
              v-model="form.confirmPassword"
              type="password"
              label="Confirm New Password"
              placeholder="Re-enter your password"
              :error="errors.confirmPassword"
              required
            />

            <p v-if="resetError" class="text-sm text-red-600">{{ resetError }}</p>

            <BaseButton
              type="submit"
              full-width
              size="lg"
              :loading="authStore.isLoading"
            >
              Reset Password
            </BaseButton>
          </form>

          <p class="mt-6 text-center text-gray-500">
            Remember your password?
            <RouterLink
              :to="{ name: 'login', query: redirectQuery }"
              class="text-primary-600 hover:text-primary-700 font-medium"
            >
              Sign in
            </RouterLink>
          </p>
        </template>
      </div>
    </div>
  </div>
</template>
