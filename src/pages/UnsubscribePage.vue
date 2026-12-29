<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import BaseButton from '@/components/common/BaseButton.vue'
import { emailUnsubscribeApi } from '@/api/email'
import { formatApiError } from '@/utils/apiErrors'

/**
 * The campaign email's unsubscribe link (`/unsubscribe?token=...`). Works
 * signed-out: the token names the address, the page confirms before
 * unsubscribing, and every state (missing/invalid link, confirmation,
 * done) is spelled out.
 */
const route = useRoute()

type UnsubscribeState = 'loading' | 'confirm' | 'invalid' | 'missing' | 'done'

const state = ref<UnsubscribeState>('loading')
const email = ref('')
const working = ref(false)
const error = ref('')

const tokenFromQuery = (): string => {
  const raw = route.query.token
  const token = Array.isArray(raw) ? raw[0] : raw
  return typeof token === 'string' ? token.trim() : ''
}

onMounted(async () => {
  const token = tokenFromQuery()
  if (!token) {
    state.value = 'missing'
    return
  }

  try {
    const result = await emailUnsubscribeApi.verify(token)
    email.value = result.email
    state.value = 'confirm'
  } catch (err) {
    error.value = ''
    state.value = 'invalid'
    // Keep the backend wording available for the invalid state's detail line.
    if (err && typeof err === 'object') error.value = formatApiError(err, '')
  }
})

const confirm = async () => {
  const token = tokenFromQuery()
  if (!token || working.value) return

  working.value = true
  error.value = ''
  try {
    const result = await emailUnsubscribeApi.unsubscribe(token)
    email.value = result.email || email.value
    state.value = 'done'
  } catch (err) {
    error.value = formatApiError(err, 'Something went wrong. Please try again.')
  } finally {
    working.value = false
  }
}
</script>

<template>
  <div class="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12">
    <div class="w-full max-w-md">
      <div class="bg-white rounded-xl shadow-sm p-8">
        <template v-if="state === 'loading'">
          <div class="text-center">
            <p class="text-gray-500">Checking your unsubscribe link…</p>
          </div>
        </template>

        <template v-else-if="state === 'missing'">
          <div class="text-center">
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Link incomplete</h1>
            <p class="text-gray-500">
              This page needs the unsubscribe link from the email. Open the
              "Unsubscribe" link at the bottom of one of our emails and try again.
            </p>
          </div>
        </template>

        <template v-else-if="state === 'invalid'">
          <div class="text-center">
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Link expired or invalid</h1>
            <p class="text-gray-500">
              This unsubscribe link has expired or is not valid. Open the
              "Unsubscribe" link in a newer email, or contact us and we will
              remove you from the list.
            </p>
            <p v-if="error" class="text-sm text-red-600 mt-4">{{ error }}</p>
          </div>
        </template>

        <template v-else-if="state === 'confirm'">
          <div class="text-center mb-8">
            <h1 class="text-2xl font-bold text-gray-900 mb-2">Unsubscribe</h1>
            <p class="text-gray-500">
              Stop promotional email at
            </p>
            <p class="font-medium text-gray-900 mt-1">{{ email }}</p>
          </div>

          <p class="text-sm text-gray-500 mb-6">
            You will keep receiving order and account emails — only promotional
            messages stop.
          </p>

          <p v-if="error" class="text-sm text-red-600 mb-4">{{ error }}</p>

          <BaseButton
            full-width
            size="lg"
            :loading="working"
            variant="danger"
            @click="confirm"
          >
            Unsubscribe me
          </BaseButton>
        </template>

        <template v-else>
          <div class="text-center">
            <h1 class="text-2xl font-bold text-gray-900 mb-2">You are unsubscribed</h1>
            <p class="text-gray-500">
              Promotional email will no longer be sent to
              <span class="font-medium text-gray-900">{{ email }}</span>.
            </p>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
