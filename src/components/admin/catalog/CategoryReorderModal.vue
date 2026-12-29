<script setup lang="ts">
import { ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import { useCategoryStore } from '@/stores/admin/categoryStore'
import type { Category } from '@/api/types'

const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const categoryStore = useCategoryStore()

const rows = ref<Category[]>([])
const originalIds = ref<number[]>([])

watch(
  () => props.show,
  async visible => {
    if (!visible) return
    categoryStore.clearError()
    await categoryStore.fetchOrderingRows()
    rows.value = [...categoryStore.orderingRows]
    originalIds.value = rows.value.map(row => row.id)
  }
)

const move = (index: number, direction: -1 | 1): void => {
  const target = index + direction
  if (target < 0 || target >= rows.value.length) return
  const next = [...rows.value]
  const [row] = next.splice(index, 1)
  next.splice(target, 0, row)
  rows.value = next
}

/** Rows whose position changed, renumbered 1..n from the top. */
const changedItems = (): Array<{ id: number; display_order: number }> =>
  rows.value
    .map((row, index) => ({ id: row.id, display_order: index + 1 }))
    .filter(item => originalIds.value[item.display_order - 1] !== item.id)

const handleSave = async (): Promise<void> => {
  const items = changedItems()
  if (items.length === 0) {
    emit('close')
    return
  }

  const saved = await categoryStore.reorderCategories(items)
  if (saved) {
    emit('saved')
    emit('close')
  }
}
</script>

<template>
  <FormModal
    :show="props.show"
    title="Category Ordering"
    size="lg"
    @close="emit('close')"
    @submit="handleSave"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-500">
        Categories are ordered top to bottom and saved as their display order
        (1…{{ rows.length }}). Only rows that moved are written.
      </p>

      <div v-if="categoryStore.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
        {{ categoryStore.error }}
      </div>

      <p v-if="categoryStore.loading" class="text-sm text-gray-500">Loading categories…</p>
      <p v-else-if="rows.length === 0" class="text-sm text-gray-500">No categories yet.</p>

      <ul v-else class="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
        <li
          v-for="(row, index) in rows"
          :key="row.id"
          class="flex items-center gap-3 px-3 py-2 bg-white"
        >
          <span class="w-8 text-right text-xs font-mono text-gray-400">{{ index + 1 }}</span>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-gray-900 truncate">{{ row.name }}</p>
            <p class="text-xs text-gray-400 truncate">{{ row.slug }}</p>
          </div>
          <button
            type="button"
            :disabled="index === 0"
            class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            aria-label="Move up"
            title="Move up"
            @click="move(index, -1)"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            :disabled="index === rows.length - 1"
            class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            aria-label="Move down"
            title="Move down"
            @click="move(index, 1)"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </li>
      </ul>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="categoryStore.bulkBusy || categoryStore.loading"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {{ categoryStore.bulkBusy ? 'Saving…' : 'Save order' }}
      </button>
    </template>
  </FormModal>
</template>
