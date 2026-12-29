<script setup lang="ts">
import { computed } from 'vue'
import type { PriceFetchStatus } from '@/api/types'

const props = defineProps<{
  /** One fetch attempt's outcome; `null` means "never fetched". */
  status?: PriceFetchStatus | null
  size?: 'sm' | 'md'
}>()

const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
  OK: { bg: 'bg-green-100', text: 'text-green-800', label: 'Fetched' },
  NO_PRICE: { bg: 'bg-gray-100', text: 'text-gray-700', label: 'No price' },
  BLOCKED: { bg: 'bg-red-100', text: 'text-red-800', label: 'Blocked' },
  NOT_FOUND: { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Not found' },
  PARSE_ERROR: { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Unreadable price' },
  NETWORK_ERROR: { bg: 'bg-rose-100', text: 'text-rose-800', label: 'Network error' }
}

const config = computed(() => {
  if (!props.status) return null
  return statusConfig[props.status] ?? { bg: 'bg-gray-100', text: 'text-gray-700', label: props.status }
})

const sizeClass = computed(() => (props.size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'))
</script>

<template>
  <span
    v-if="config"
    :class="[config.bg, config.text, sizeClass]"
    class="inline-flex items-center font-medium rounded-full"
  >
    {{ config.label }}
  </span>
  <span v-else class="text-gray-400">—</span>
</template>
