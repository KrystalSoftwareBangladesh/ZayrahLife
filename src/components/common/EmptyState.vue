<script setup lang="ts">
import BaseButton from '@/components/common/BaseButton.vue'

/**
 * The app-wide empty state for lists and grids: a neutral icon, an
 * explanatory message and an optional recovery action. Used on every data
 * surface so "nothing here yet" reads the same across the app.
 */
withDefaults(defineProps<{
  title: string
  description?: string
  /** Label of the optional recovery action (emits `action`). */
  actionLabel?: string
}>(), {
  description: '',
  actionLabel: ''
})

defineEmits<{ action: [] }>()
</script>

<template>
  <div class="text-center py-16" role="status">
    <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-gray-100 mb-4">
      <slot name="icon">
        <svg class="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
          />
        </svg>
      </slot>
    </div>
    <p class="text-gray-500 mb-4">{{ title }}</p>
    <p v-if="description" class="text-sm text-gray-500 mb-6">{{ description }}</p>
    <BaseButton v-if="actionLabel" variant="outline" @click="$emit('action')">
      {{ actionLabel }}
    </BaseButton>
  </div>
</template>
