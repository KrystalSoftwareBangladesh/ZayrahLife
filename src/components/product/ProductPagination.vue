<script setup lang="ts">
import { computed } from 'vue'
import BaseButton from '@/components/common/BaseButton.vue'
import type { CatalogPagination } from '@/stores/products'

const props = withDefaults(defineProps<{
  pagination: CatalogPagination
  loading?: boolean
}>(), {
  loading: false
})

const emit = defineEmits<{
  change: [page: number]
}>()

const rangeStart = computed(() =>
  props.pagination.count === 0 ? 0 : (props.pagination.currentPage - 1) * props.pagination.pageSize + 1
)
const rangeEnd = computed(() =>
  Math.min(props.pagination.currentPage * props.pagination.pageSize, props.pagination.count)
)

/** A window of at most five page numbers around the current page. */
const pages = computed<number[]>(() => {
  const total = props.pagination.totalPages
  const current = props.pagination.currentPage
  const start = Math.min(Math.max(current - 2, 1), Math.max(total - 4, 1))
  const end = Math.min(start + 4, total)
  const list: number[] = []
  for (let page = start; page <= end; page += 1) list.push(page)
  return list
})

const goTo = (page: number) => {
  if (
    page === props.pagination.currentPage ||
    page < 1 ||
    page > props.pagination.totalPages ||
    props.loading
  ) return
  emit('change', page)
}
</script>

<template>
  <div v-if="pagination.count > 0" class="flex flex-col items-center gap-4 mt-8">
    <p class="text-sm text-gray-500">
      Showing {{ rangeStart }}–{{ rangeEnd }} of {{ pagination.count }} product{{ pagination.count !== 1 ? 's' : '' }}
    </p>

    <div v-if="pagination.totalPages > 1" class="flex items-center gap-2">
      <BaseButton
        size="sm"
        variant="outline"
        :disabled="pagination.currentPage <= 1 || loading"
        @click="goTo(pagination.currentPage - 1)"
      >
        Previous
      </BaseButton>

      <button
        v-for="page in pages"
        :key="page"
        type="button"
        :class="[
          'min-w-[2.25rem] px-2 py-1.5 rounded-lg text-sm font-medium transition-colors',
          page === pagination.currentPage
            ? 'bg-primary-700 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        ]"
        :disabled="loading"
        @click="goTo(page)"
      >
        {{ page }}
      </button>

      <BaseButton
        size="sm"
        variant="outline"
        :disabled="pagination.currentPage >= pagination.totalPages || loading"
        @click="goTo(pagination.currentPage + 1)"
      >
        Next
      </BaseButton>
    </div>
  </div>
</template>
