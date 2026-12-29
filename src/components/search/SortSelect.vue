<script setup lang="ts">
import { CATALOG_SORT_OPTIONS, type CatalogSort } from '@/stores/products'

defineProps<{
  modelValue: CatalogSort
}>()

const emit = defineEmits<{
  'update:modelValue': [value: CatalogSort]
}>()

const onChange = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLSelectElement).value as CatalogSort)
}
</script>

<template>
  <label class="inline-flex items-center gap-2 text-sm text-gray-600">
    <span class="whitespace-nowrap">Sort by</span>
    <select
      :value="modelValue"
      class="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
      @change="onChange"
    >
      <option
        v-for="option in CATALOG_SORT_OPTIONS"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </option>
    </select>
  </label>
</template>
