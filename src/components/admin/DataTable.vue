<script setup lang="ts" generic="T">
/**
 * Shared admin data table (issue #184 typed generically).
 *
 * `generic="T"` makes the row type flow from `:data` into the scoped slots:
 * `#name="{ row }"` in a parent receives the element type of the bound array,
 * and `@row-click` carries the same `T`. Parents need no markup changes —
 * where a slot read was previously untyped, the row type now comes from the
 * source array in the parent's own script.
 */

export interface DataTableColumn {
  key: string
  label: string
  width?: string
}

/**
 * The per-column cell value behind `row[column.key]`. Column keys are dynamic
 * strings, so this has no static type — it stays permissively typed so every
 * existing cell template keeps compiling unchanged (batch constraint: parent
 * templates are not touched). The ROW is what this component types.
 */
type CellValue = any

const props = defineProps<{
  columns: DataTableColumn[]
  data: readonly T[]
  loading?: boolean
}>()

defineEmits<{ 'row-click': [row: T] }>()

/** Named cell slots receive the typed row and the raw cell value. */
defineSlots<{
  [key: string]: (_props: { row: T; value: CellValue }) => unknown
}>()

/** Rows keyed by `id` when they carry one (stable re-render), else by index. */
function rowKey(row: T, index: number): string | number {
  if (row !== null && typeof row === 'object' && 'id' in row) {
    const id = row.id
    if (typeof id === 'number' || typeof id === 'string') return id
  }
  return index
}

/** The raw cell value behind `column.key` (rows are field-addressable). */
function cellValue(row: T, key: string): unknown {
  return (row as Record<string, unknown>)[key]
}
</script>

<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
    <div class="overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th
              v-for="column in props.columns"
              :key="column.key"
              class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              :style="column.width ? { width: column.width } : {}"
            >
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          <tr v-if="props.loading">
            <td :colspan="props.columns.length" class="px-6 py-12 text-center text-gray-500">
              <div class="flex items-center justify-center">
                <svg class="animate-spin h-6 w-6 text-primary-600 mr-2" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Loading...
              </div>
            </td>
          </tr>
          <tr v-else-if="props.data.length === 0">
            <td :colspan="props.columns.length" class="px-6 py-12 text-center text-gray-500">
              No data available
            </td>
          </tr>
          <tr
            v-else
            v-for="(row, index) in props.data"
            :key="rowKey(row, index)"
            class="hover:bg-gray-50 cursor-pointer transition-colors"
            @click="$emit('row-click', row)"
          >
            <td
              v-for="column in props.columns"
              :key="column.key"
              class="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
            >
              <slot :name="column.key" :row="row" :value="cellValue(row, column.key)">
                {{ cellValue(row, column.key) }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
