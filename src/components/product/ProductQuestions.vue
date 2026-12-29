<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useQuestionStore } from '@/stores/questions'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import type { ProductQuestion, ProductQuestionCreateRequest } from '@/api/types'

const props = defineProps<{
  productId: number | string
}>()

const authStore = useAuthStore()
const questionStore = useQuestionStore()
const route = useRoute()

const question = ref('')
const name = ref('')
const email = ref('')
const phone = ref('')
const formError = ref('')

const isLoggedIn = computed(() => authStore.isAuthenticated)

const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

const isPending = (item: ProductQuestion) => String(item.status).toUpperCase() === 'PENDING'

watch(() => props.productId, (id) => {
  if (id != null && id !== '') {
    questionStore.reset()
    void questionStore.load(id)
  }
}, { immediate: true })

const submitQuestion = async () => {
  formError.value = ''

  if (!question.value.trim()) {
    formError.value = 'Please write your question.'
    return
  }
  if (!isLoggedIn.value && !name.value.trim()) {
    formError.value = 'Please tell us your name.'
    return
  }
  if (!isLoggedIn.value && !email.value.trim() && !phone.value.trim()) {
    formError.value = 'Please leave an email or a phone number so we can reach you.'
    return
  }

  const payload: ProductQuestionCreateRequest = { question: question.value.trim() }
  if (!isLoggedIn.value) {
    payload.name = name.value.trim()
    if (email.value.trim()) payload.email = email.value.trim()
    if (phone.value.trim()) payload.phone = phone.value.trim()
  }

  const result = await questionStore.ask(props.productId, payload)

  if (result.success) {
    question.value = ''
    name.value = ''
    email.value = ''
    phone.value = ''
  } else {
    formError.value = result.error || 'Failed to submit the question'
  }
}
</script>

<template>
  <div>
    <div v-if="questionStore.loading && questionStore.questions.length === 0" class="text-gray-500">
      Loading questions…
    </div>

    <div v-else-if="questionStore.questions.length === 0" class="text-gray-500 mb-8">
      No questions yet. Be the first to ask about this product.
    </div>

    <div v-else class="space-y-6 mb-8">
      <div v-for="item in questionStore.questions" :key="item.id" class="border-b border-gray-100 pb-6">
        <div class="flex items-center gap-2 mb-1">
          <p class="font-medium text-gray-900">{{ item.question }}</p>
          <span
            v-if="isPending(item)"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-yellow-100 text-yellow-700"
          >
            Awaiting answer
          </span>
        </div>
        <p v-if="item.answer" class="text-gray-600 ml-4 pl-4 border-l-2 border-primary-100">{{ item.answer }}</p>
        <p class="text-sm text-gray-500 mt-2">
          Asked by {{ item.asker_name || 'Customer' }} — {{ formatDate(item.created_at) }}
          <template v-if="item.answered_at"> · Answered {{ formatDate(item.answered_at) }}</template>
        </p>
      </div>

      <BaseButton
        v-if="questionStore.hasMore()"
        variant="outline"
        :loading="questionStore.loading"
        @click="questionStore.loadMore(productId)"
      >
        Load More Questions
      </BaseButton>
    </div>

    <div class="bg-gray-50 rounded-xl p-6">
      <h3 class="text-lg font-semibold text-gray-900 mb-4">Have a Question?</h3>

      <p v-if="questionStore.submitMessage" class="mb-4 text-sm text-green-700 bg-green-50 rounded-lg p-3">
        {{ questionStore.submitMessage }}
      </p>

      <form class="space-y-4" @submit.prevent="submitQuestion">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Your Question</label>
          <textarea
            v-model="question"
            rows="3"
            required
            class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <template v-if="!isLoggedIn">
          <BaseInput v-model="name" label="Your Name" required />
          <BaseInput v-model="email" label="Email (optional)" type="email" />
          <BaseInput v-model="phone" label="Phone (optional)" type="tel" />
          <p class="text-xs text-gray-500">
            Leave an email or a phone number so we can reach you with the answer.
          </p>
        </template>

        <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>

        <BaseButton type="submit" :loading="questionStore.submitting">Ask Question</BaseButton>

        <p v-if="!isLoggedIn" class="text-xs text-gray-500">
          Know the answer?
          <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }" class="text-primary-600">
            Sign in
          </RouterLink>
          to ask as a verified customer.
        </p>
      </form>
    </div>
  </div>
</template>
