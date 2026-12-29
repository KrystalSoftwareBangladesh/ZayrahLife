<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@/utils/format'

type PriceDisplaySize = 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(defineProps<{
  price: number
  originalPrice?: number | null
  size?: PriceDisplaySize
  /** Overrides the active display currency symbol (see `utils/format`). */
  currency?: string
}>(), {
  originalPrice: null,
  size: 'md',
  currency: undefined
})

const formattedPrice = computed(() => {
  return formatMoney(props.price, { currencySymbol: props.currency })
})

const formattedOriginalPrice = computed(() => {
  if (!props.originalPrice) return null
  return formatMoney(props.originalPrice, { currencySymbol: props.currency })
})

const discount = computed(() => {
  if (!props.originalPrice) return 0
  return Math.round((1 - props.price / props.originalPrice) * 100)
})
</script>

<template>
  <div class="flex items-center gap-2 flex-wrap">
    <span
      :class="[
        'font-bold text-gray-900',
        {
          'text-sm': size === 'sm',
          'text-lg': size === 'md',
          'text-2xl': size === 'lg',
          'text-3xl': size === 'xl'
        }
      ]"
    >
      {{ formattedPrice }}
    </span>
    <span
      v-if="originalPrice"
      :class="[
        'text-gray-500 line-through',
        {
          'text-xs': size === 'sm',
          'text-sm': size === 'md',
          'text-base': size === 'lg',
          'text-lg': size === 'xl'
        }
      ]"
    >
      {{ formattedOriginalPrice }}
    </span>
    <span
      v-if="discount > 0"
      class="px-2 py-0.5 text-xs font-semibold text-white bg-red-600 rounded-full"
    >
      -{{ discount }}%
    </span>
  </div>
</template>
