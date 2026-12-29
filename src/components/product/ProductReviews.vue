<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useReviewStore } from '@/stores/reviews'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import type { ProductReview } from '@/api/types'

const props = defineProps<{
  productId: number | string
}>()

const authStore = useAuthStore()
const reviewStore = useReviewStore()
const route = useRoute()

const rating = ref(5)
const title = ref('')
const body = ref('')
const formError = ref('')

const summary = computed(() => reviewStore.summary)
const eligibility = computed(() => reviewStore.eligibility)
const isLoggedIn = computed(() => authStore.isAuthenticated)

const averageLabel = computed(() => {
  const average = summary.value?.average_rating
  return typeof average === 'number' ? average.toFixed(1) : null
})

const eligibilityMessage = computed(() => {
  if (!eligibility.value || eligibility.value.can_review) return ''
  if (eligibility.value.reason === 'NOT_PURCHASED') {
    return 'Only customers who have purchased this product can review it.'
  }
  if (eligibility.value.reason === 'ALREADY_REVIEWED') {
    return 'You have already reviewed this product.'
  }
  return 'You cannot review this product right now.'
})

const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

const isPending = (review: ProductReview) => String(review.status) === '1' || String(review.status).toUpperCase() === 'PENDING'

watch(() => props.productId, (id) => {
  if (id != null && id !== '') {
    reviewStore.reset()
    void reviewStore.load(id)
  }
}, { immediate: true })

const setRating = (value: number) => {
  rating.value = value
}

const submitReview = async () => {
  formError.value = ''

  if (!title.value.trim()) {
    formError.value = 'Please add a title.'
    return
  }
  if (!body.value.trim()) {
    formError.value = 'Please write your review.'
    return
  }

  const result = await reviewStore.submit(props.productId, {
    rating: rating.value,
    title: title.value.trim(),
    body: body.value.trim()
  })

  if (result.success) {
    rating.value = 5
    title.value = ''
    body.value = ''
  } else {
    formError.value = result.error || 'Failed to submit the review'
  }
}
</script>

<template>
  <div>
    <div class="flex items-center gap-4 mb-6">
      <div class="flex items-center gap-2">
        <svg
          v-for="i in 5"
          :key="i"
          class="w-6 h-6"
          :class="i <= Math.round(summary?.average_rating || 0) ? 'text-yellow-400' : 'text-gray-200'"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      </div>
      <span class="text-gray-700 font-medium">
        {{ averageLabel || 'No' }} out of 5
        <span class="text-gray-500 font-normal">({{ summary?.total_reviews || 0 }} {{ (summary?.total_reviews || 0) === 1 ? 'review' : 'reviews' }})</span>
      </span>
    </div>

    <div v-if="reviewStore.loading && reviewStore.reviews.length === 0" class="text-gray-500">
      Loading reviews…
    </div>

    <div v-else-if="reviewStore.reviews.length === 0" class="text-gray-500 mb-8">
      No reviews yet. Be the first to review this product.
    </div>

    <div v-else class="space-y-6 mb-8">
      <div v-for="review in reviewStore.reviews" :key="review.id" class="border-b border-gray-100 pb-6">
        <div class="flex items-center gap-2 mb-1">
          <div class="flex">
            <svg
              v-for="i in 5"
              :key="i"
              class="w-4 h-4"
              :class="i <= review.rating ? 'text-yellow-400' : 'text-gray-200'"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
          </div>
          <h4 class="font-semibold text-gray-900">{{ review.title }}</h4>
          <span
            v-if="isPending(review)"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-yellow-100 text-yellow-700"
          >
            Pending
          </span>
          <span
            v-if="review.is_verified_purchase"
            class="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-700"
          >
            Verified Purchase
          </span>
        </div>
        <p class="text-gray-600 mb-2">{{ review.body }}</p>
        <p class="text-sm text-gray-500">
          {{ review.created_by?.full_name || 'Customer' }} — {{ formatDate(review.created_at) }}
        </p>
      </div>

      <BaseButton
        v-if="reviewStore.hasMore()"
        variant="outline"
        :loading="reviewStore.loading"
        @click="reviewStore.loadMore(productId)"
      >
        Load More Reviews
      </BaseButton>
    </div>

    <div class="bg-gray-50 rounded-xl p-6">
      <h3 class="text-lg font-semibold text-gray-900 mb-4">Write a Review</h3>

      <p v-if="reviewStore.submitMessage" class="mb-4 text-sm text-green-700 bg-green-50 rounded-lg p-3">
        {{ reviewStore.submitMessage }}
      </p>

      <template v-if="isLoggedIn && eligibility?.can_review">
        <form class="space-y-4" @submit.prevent="submitReview">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Your Rating</label>
            <div class="flex gap-1">
              <button
                v-for="i in 5"
                :key="i"
                type="button"
                class="p-1"
                :aria-label="`Rate ${i} star(s)`"
                @click="setRating(i)"
              >
                <svg
                  class="w-7 h-7"
                  :class="i <= rating ? 'text-yellow-400' : 'text-gray-200'"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              </button>
            </div>
          </div>

          <BaseInput v-model="title" label="Title" required />

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Your Review</label>
            <textarea
              v-model="body"
              rows="4"
              required
              class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>

          <BaseButton type="submit" :loading="reviewStore.submitting">Submit Review</BaseButton>
        </form>
      </template>

      <template v-else-if="isLoggedIn">
        <p class="text-gray-600">{{ eligibilityMessage }}</p>
      </template>

      <template v-else>
        <p class="text-gray-600">
          Please
          <RouterLink :to="{ name: 'login', query: { redirect: route.fullPath } }" class="text-primary-600 font-medium">
            sign in
          </RouterLink>
          to write a review. Only customers who have purchased this product can review it.
        </p>
      </template>
    </div>
  </div>
</template>
