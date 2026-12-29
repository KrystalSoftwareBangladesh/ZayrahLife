<script setup lang="ts">
import { computed, ref } from 'vue'
import { useFocusTrap } from '@/composables/useFocusTrap'

type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(defineProps<{
  show?: boolean
  title?: string
  size?: ModalSize
}>(), {
  show: false,
  title: '',
  size: 'md'
})

const emit = defineEmits<{ close: [] }>()

const close = () => {
  emit('close')
}

// issue #181: dialog semantics + keyboard focus management.
let modalCounter = 0
const titleId = `base-modal-title-${(modalCounter += 1)}`
const panelRef = ref<HTMLElement | null>(null)

useFocusTrap(panelRef, {
  active: computed(() => props.show),
  onEscape: close
})
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="show"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        @click.self="close"
      >
        <div class="fixed inset-0 bg-black bg-opacity-50" @click="close" />
        <div
          ref="panelRef"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="title ? titleId : undefined"
          :aria-label="title ? undefined : 'Dialog'"
          tabindex="-1"
          :class="[
            'relative bg-white rounded-xl shadow-xl z-10 max-h-[90vh] overflow-auto focus:outline-none',
            {
              'w-full max-w-sm': size === 'sm',
              'w-full max-w-md': size === 'md',
              'w-full max-w-lg': size === 'lg',
              'w-full max-w-2xl': size === 'xl'
            }
          ]"
        >
          <div v-if="title" class="flex items-center justify-between px-6 py-4 border-b">
            <h3 :id="titleId" class="text-lg font-semibold text-gray-900">{{ title }}</h3>
            <button
              type="button"
              aria-label="Close dialog"
              class="p-1 text-gray-500 hover:text-gray-700 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
              @click="close"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div class="p-6">
            <slot />
          </div>
          <div v-if="$slots.footer" class="px-6 py-4 border-t bg-gray-50 rounded-b-xl">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
