<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import { useCategoryStore } from '@/stores/admin/categoryStore'
import type { CategoryImportKind } from '@/api/types'

const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ close: []; imported: [] }>()

const categoryStore = useCategoryStore()

const file = ref<File | null>(null)
const localError = ref('')

const KIND_BY_EXTENSION: Record<string, CategoryImportKind> = {
  csv: 'csv',
  json: 'json',
  xlsx: 'xlsx'
}

const kind = computed<CategoryImportKind | null>(() => {
  const name = file.value?.name.toLowerCase() || ''
  const extension = name.split('.').pop() || ''
  return KIND_BY_EXTENSION[extension] || null
})

const kindLabel = computed(() => {
  if (!file.value) return ''
  return kind.value ? kind.value.toUpperCase() : 'unsupported file'
})

const result = computed(() => categoryStore.importResult)

watch(
  () => props.show,
  visible => {
    if (!visible) return
    file.value = null
    localError.value = ''
    categoryStore.clearImportResult()
    categoryStore.clearError()
  }
)

const handleFileChange = (event: Event): void => {
  const input = event.target as HTMLInputElement
  file.value = input.files?.[0] ?? null
  localError.value = ''
}

const handleSubmit = async (): Promise<void> => {
  if (!file.value) {
    localError.value = 'Choose a CSV, JSON or XLSX file first.'
    return
  }
  if (!kind.value) {
    localError.value = 'Only .csv, .json and .xlsx files can be imported.'
    return
  }

  const imported = await categoryStore.importCategories(kind.value, file.value)
  if (imported) {
    emit('imported')
  }
}
</script>

<template>
  <FormModal
    :show="props.show"
    title="Import Categories"
    @close="emit('close')"
    @submit="handleSubmit"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-500">
        Upload a category file. CSV/XLSX rows are
        <span class="font-mono text-xs">name, description, parent_id</span> (header row required);
        JSON accepts a flat or nested <span class="font-mono text-xs">name/description/children</span> array.
      </p>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">File</label>
        <input
          type="file"
          accept=".csv,.json,.xlsx"
          class="block w-full text-sm text-gray-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
          @change="handleFileChange"
        />
        <p v-if="file" class="mt-1 text-xs text-gray-500">
          {{ file.name }} · {{ kindLabel }}
        </p>
      </div>

      <p v-if="localError" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
        {{ localError }}
      </p>
      <p
        v-else-if="categoryStore.error"
        class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600"
      >
        {{ categoryStore.error }}
      </p>

      <div
        v-if="result"
        class="p-4 rounded-lg border text-sm"
        :class="result.success ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'"
      >
        <p class="font-medium text-gray-900">
          {{ result.success ? 'Import complete' : 'Import finished with errors' }} ·
          {{ result.created }} categor{{ result.created === 1 ? 'y' : 'ies' }} created
        </p>
        <ul v-if="result.errors.length" class="mt-2 space-y-1 text-red-700 list-disc list-inside">
          <li v-for="(message, index) in result.errors" :key="index">{{ message }}</li>
        </ul>
        <ul
          v-if="result.created_categories?.length"
          class="mt-2 space-y-1 text-gray-600 list-disc list-inside"
        >
          <li v-for="(path, index) in result.created_categories" :key="index">{{ path }}</li>
        </ul>
      </div>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="categoryStore.importing"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {{ categoryStore.importing ? 'Importing…' : 'Import' }}
      </button>
    </template>
  </FormModal>
</template>
