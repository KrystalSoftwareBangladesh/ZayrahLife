<script setup lang="ts">
import type { CategoryTreeNode } from '@/api/types'

const props = defineProps<{
  node: CategoryTreeNode
  selectedIds: number[]
  expandedIds: number[]
  childrenMap: Record<number, CategoryTreeNode[]>
}>()

const emit = defineEmits<{
  toggle: [id: number]
  expand: [node: CategoryTreeNode]
}>()

const isSelected = () => props.selectedIds.includes(props.node.id)
const isExpanded = () => props.expandedIds.includes(props.node.id)
const children = () => props.childrenMap[props.node.id] ?? []
</script>

<template>
  <div>
    <div class="flex items-center gap-1">
      <button
        v-if="node.has_children"
        type="button"
        class="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100"
        :aria-label="isExpanded() ? 'Collapse' : 'Expand'"
        @click="emit('expand', node)"
      >
        <svg
          class="w-4 h-4 transition-transform"
          :class="{ 'rotate-90': isExpanded() }"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
        </svg>
      </button>
      <span v-else class="w-6" aria-hidden="true" />
      <button
        type="button"
        :class="[
          'flex-1 text-left px-3 py-2 rounded-lg text-sm transition-colors',
          isSelected()
            ? 'bg-primary-100 text-primary-700'
            : 'hover:bg-gray-100 text-gray-600'
        ]"
        @click="emit('toggle', node.id)"
      >
        {{ node.name }}
      </button>
    </div>

    <div v-if="isExpanded() && children().length > 0" class="ml-4 border-l border-gray-100 pl-1">
      <ProductCategoryNode
        v-for="child in children()"
        :key="child.id"
        :node="child"
        :selected-ids="selectedIds"
        :expanded-ids="expandedIds"
        :children-map="childrenMap"
        @toggle="emit('toggle', $event)"
        @expand="emit('expand', $event)"
      />
    </div>
  </div>
</template>
