<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'

const route = useRoute()
const authStore = useAuthStore()

const email = ref('')
const emailError = ref('')
const requestError = ref('')
const submitted = ref(false)

// Keep a guarded redirect alive across the forgot-password round trip.
const redirectQuery = computed(() => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  return redirect.startsWith('/') ? { redirect } : {}
})

const validate = (): boolean => {
  emailError.value = ''

  if (!email.value.trim()) {
    emailError.value = 'Email is required'
  } else if (!/\S+@\S+\.\S+/.test(email.value.trim())) {
    emailError.value = 'Please enter a valid email'
  }

  return !emailError.value
}

const handleSubmit = async (): Promise<void> => {
  if (!validate()) return

  requestError.value = ''
  const result = await authStore.requestPasswordReset(email.value.trim())

  if (result.success) {
    submitted.value = true
  } else {
    requestError.value = result.error || 'Failed to send the reset email'
  }
}
</script>

<template>
  <div class="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12">
    <div class="w-full max-w-md">
      <div class="bg-white rounded-xl shadow-sm p-8">
        <template v-if="!submitted">
          <div class="text-center mb-8">
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Forgot Password?</h1>
            <p class="text-gray-500">
              Enter your email and we'll send you a link to reset your password
            </p>
          </div>

          <form @submit.prevent="handleSubmit" class="space-y-6">
            <BaseInput
              v-model="email"
              type="email"
              label="Email"
              placeholder="you@example.com"
              :error="emailError"
              required
            />

            <p v-if="requestError" class="text-sm text-red-600">{{ requestError }}</p>

            <BaseButton
              type="submit"
              full-width
              size="lg"
              :loading="authStore.isLoading"
            >
              Send Reset Link
            </BaseButton>
          </form>
        </template>

        <template v-else>
          <div class="text-center">
            <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-primary-100 mb-4">
              <svg class="h-6 w-6 text-primary-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Check Your Email</h1>
            <p class="text-gray-500">
              If an account exists for
              <span class="font-medium text-gray-900">{{ email.trim() }}</span>,
              we've sent a link to reset the password. The link can only be used once.
            </p>
            <p class="text-gray-500 mt-2">
              Didn't get the email? Check your spam folder or try again.
            </p>
          </div>

          <div class="mt-6 space-y-3">
            <BaseButton
              variant="outline"
              full-width
              size="lg"
              :loading="authStore.isLoading"
              @click="handleSubmit"
            >
              Resend Email
            </BaseButton>

            <RouterLink
              :to="{ name: 'login', query: redirectQuery }"
              class="block text-center text-primary-600 hover:text-primary-700 font-medium"
            >
              Back to Sign In
            </RouterLink>
          </div>
        </template>

        <p v-if="!submitted" class="mt-6 text-center text-gray-500">
          Remember your password?
          <RouterLink
            :to="{ name: 'login', query: redirectQuery }"
            class="text-primary-600 hover:text-primary-700 font-medium"
          >
            Sign in
          </RouterLink>
        </p>
      </div>
    </div>
  </div>
</template>
