<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { verificationApi } from '@/api/verification'
import BaseButton from '@/components/common/BaseButton.vue'
import { formatApiError } from '@/utils/apiErrors'

const route = useRoute()

function queryString(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : ''
  return typeof value === 'string' ? value : ''
}

// The emailed verification link points at `/verify-email?token=…`
// (POST /api/v1/auth/email-verification/confirm/ `{ token }`; open to
// guests, so no session is required to complete it).
const token = computed(() => queryString(route.query.token))
const linkMissing = computed(() => !token.value)

const verifying = ref(false)
const verified = ref(false)
const invalidLink = ref(false)
const errorMessage = ref('')
const resultMessage = ref('')

/** The backend rejects an unknown, expired or used token with a 400. */
function isInvalidTokenError(status: number | undefined, message: string | undefined): boolean {
  if (status !== undefined && [400, 401, 403, 404, 410].includes(status)) return true
  return /token|link|expired|verified/i.test(message ?? '')
}

const confirm = async (): Promise<void> => {
  if (linkMissing.value) {
    invalidLink.value = true
    return
  }

  verifying.value = true
  errorMessage.value = ''
  resultMessage.value = ''

  try {
    const response = await verificationApi.confirmEmailVerification({ token: token.value })
    resultMessage.value = response.message || 'Email address verified successfully.'
    verified.value = true
  } catch (err) {
    const apiError = err as { status?: number; message?: string }
    if (isInvalidTokenError(apiError.status, apiError.message)) {
      invalidLink.value = true
    } else {
      errorMessage.value = formatApiError(err, 'Failed to verify your email address')
    }
  } finally {
    verifying.value = false
  }
}

onMounted(() => {
  void confirm()
})
</script>

<template>
  <div class="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12">
    <div class="w-full max-w-md">
      <div class="bg-white rounded-xl shadow-sm p-8">
        <!-- Missing or rejected token: the link cannot be used. -->
        <template v-if="invalidLink">
          <div class="text-center">
            <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
              <svg class="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Invalid or Expired Link</h1>
            <p class="text-gray-500">
              This email verification link is invalid, already used or has expired.
              Request a new verification email from your profile.
            </p>
          </div>

          <div class="mt-6">
            <RouterLink :to="{ name: 'profile' }">
              <BaseButton full-width size="lg">Go to Your Profile</BaseButton>
            </RouterLink>
          </div>
        </template>

        <!-- Verification completed. -->
        <template v-else-if="verified">
          <div class="text-center">
            <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-primary-100 mb-4">
              <svg class="h-6 w-6 text-primary-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Email Verified</h1>
            <p class="text-gray-500">
              {{ resultMessage }}
            </p>
          </div>

          <div class="mt-6">
            <RouterLink :to="{ name: 'profile' }">
              <BaseButton full-width size="lg">Go to Your Profile</BaseButton>
            </RouterLink>
          </div>
        </template>

        <!-- Confirming the token. -->
        <template v-else>
          <div class="text-center">
            <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-primary-100 mb-4">
              <svg class="h-6 w-6 text-primary-700 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
              </svg>
            </div>
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Verifying Your Email</h1>
            <p class="text-gray-500">
              {{ verifying ? 'Checking your verification link…' : 'One moment.' }}
            </p>
          </div>

          <div v-if="errorMessage" class="mt-6">
            <p class="text-sm text-red-600 text-center mb-4">{{ errorMessage }}</p>
            <BaseButton full-width size="lg" @click="confirm">Try Again</BaseButton>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
