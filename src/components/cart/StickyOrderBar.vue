<script setup lang="ts">
import BaseButton from '@/components/common/BaseButton.vue'

/**
 * Mobile-only sticky action bar for the cart/checkout screens (issue #185):
 * the running total stays visible with the primary action while the desktop
 * layout keeps the sticky order summary column.
 */
withDefaults(defineProps<{
  /** Primary action label, e.g. `Proceed to Checkout`. */
  actionLabel: string
  /** Pre-formatted total shown next to the action. */
  totalLabel: string
  disabled?: boolean
  loading?: boolean
}>(), {
  disabled: false,
  loading: false
})

const emit = defineEmits<{ action: [] }>()
</script>

<template>
  <div
    class="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-gray-200 bg-white p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]"
  >
    <div class="flex items-center justify-between gap-4">
      <div>
        <p class="text-xs text-gray-500">Total</p>
        <p class="text-lg font-bold text-gray-900">{{ totalLabel }}</p>
      </div>
      <BaseButton size="md" :disabled="disabled" :loading="loading" @click="emit('action')">
        {{ actionLabel }}
      </BaseButton>
    </div>
  </div>
</template>
