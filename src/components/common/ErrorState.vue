<script setup lang="ts">
import BaseButton from '@/components/common/BaseButton.vue'

/**
 * The app-wide error card: a tinted alert with the message (already formatted
 * through `formatApiError`) and a retry action. Used on every data surface so
 * failures read the same across the storefront and the admin panel.
 */
withDefaults(defineProps<{
  /** Error message to show; pass `formatApiError(err, fallback)` output. */
  message: string
  /** Short heading above the message. */
  title?: string
  retryLabel?: string
  /** Hide the retry action when the failure cannot be retried. */
  retryable?: boolean
}>(), {
  title: 'Something went wrong',
  retryLabel: 'Try Again',
  retryable: true
})

defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="flex items-center gap-4 p-4 bg-red-50 border border-red-200 rounded-lg" role="alert">
    <div class="flex-1">
      <p class="font-medium text-red-700">{{ title }}</p>
      <p class="text-red-600">{{ message }}</p>
    </div>
    <BaseButton v-if="retryable" size="sm" variant="outline" @click="$emit('retry')">
      {{ retryLabel }}
    </BaseButton>
  </div>
</template>
