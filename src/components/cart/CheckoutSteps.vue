<script setup lang="ts">
/**
 * Checkout progress indicator (issue #185), shared by the cart and checkout
 * screens. Steps are announced as an ordered list with `aria-current="step"`.
 */
const props = withDefaults(defineProps<{
  /** Zero-based index of the active step. */
  current: number
  /** Step labels, left to right. */
  steps?: string[]
}>(), {
  steps: () => ['Cart', 'Checkout', 'Confirmation']
})

const stateOf = (index: number): 'done' | 'current' | 'upcoming' => {
  if (index < props.current) return 'done'
  if (index === props.current) return 'current'
  return 'upcoming'
}
</script>

<template>
  <ol class="flex flex-wrap items-center gap-2 sm:gap-3" aria-label="Checkout progress">
    <li
      v-for="(step, index) in steps"
      :key="step"
      class="flex items-center gap-2 sm:gap-3"
      :aria-current="stateOf(index) === 'current' ? 'step' : undefined"
    >
      <span
        :class="[
          'flex items-center justify-center h-8 w-8 rounded-full text-sm font-semibold border',
          {
            'bg-primary-700 border-primary-700 text-white': stateOf(index) === 'done',
            'bg-white border-primary-700 text-primary-700': stateOf(index) === 'current',
            'bg-white border-gray-300 text-gray-500': stateOf(index) === 'upcoming'
          }
        ]"
        aria-hidden="true"
      >
        <svg v-if="stateOf(index) === 'done'" class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
        </svg>
        <span v-else>{{ index + 1 }}</span>
      </span>
      <span
        :class="[
          'text-sm font-medium',
          {
            'text-gray-900': stateOf(index) === 'current',
            'text-gray-600': stateOf(index) === 'done',
            'text-gray-500': stateOf(index) === 'upcoming'
          }
        ]"
      >
        {{ step }}
      </span>
      <span
        v-if="index < steps.length - 1"
        class="hidden sm:block h-px w-8 bg-gray-300"
        aria-hidden="true"
      ></span>
    </li>
  </ol>
</template>
