<script setup lang="ts">
withDefaults(defineProps<{
  modelValue?: string | number
  type?: string
  label?: string
  placeholder?: string
  error?: string
  required?: boolean
  disabled?: boolean
}>(), {
  modelValue: '',
  type: 'text',
  label: '',
  placeholder: '',
  error: '',
  required: false,
  disabled: false
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const updateValue = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

// issue #181: label/control and error association for screen readers.
let inputCounter = 0
const inputId = `base-input-${(inputCounter += 1)}`
const errorId = `${inputId}-error`
</script>

<template>
  <div class="w-full">
    <label v-if="label" :for="inputId" class="block text-sm font-medium text-gray-700 mb-1">
      {{ label }}
      <span v-if="required" class="text-red-600" aria-hidden="true">*</span>
    </label>
    <input
      :id="inputId"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :required="required"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? errorId : undefined"
      :class="[
        'w-full px-4 py-2 border rounded-lg transition-colors focus:outline-none focus:ring-2',
        error 
          ? 'border-red-500 focus:ring-red-500' 
          : 'border-gray-300 focus:ring-primary-500 focus:border-primary-500',
        disabled && 'bg-gray-100 cursor-not-allowed'
      ]"
      @input="updateValue"
    />
    <p v-if="error" :id="errorId" class="mt-1 text-sm text-red-600">{{ error }}</p>
  </div>
</template>
