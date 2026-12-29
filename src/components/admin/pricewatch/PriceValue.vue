<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    /** DRF decimal: a string (or number), or `null` when unknown. */
    price?: string | number | null
    currency?: string
  }>(),
  { price: null, currency: '' }
)

/**
 * A price cell that tells the truth: a missing price renders `—`
 * (never 0), and a real `0` renders as a price.
 */
const isMissing = computed(() => {
  return props.price === null || props.price === undefined || String(props.price).trim() === ''
})
</script>

<template>
  <span class="whitespace-nowrap">
    <template v-if="isMissing">
      <span class="text-gray-400">—</span>
    </template>
    <template v-else>
      <span>{{ price }}</span>
      <span v-if="currency" class="ml-1 text-xs text-gray-400">{{ currency }}</span>
    </template>
  </span>
</template>
