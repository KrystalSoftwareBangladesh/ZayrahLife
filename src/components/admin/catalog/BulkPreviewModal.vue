<script setup lang="ts">
import FormModal from '@/components/admin/FormModal.vue'
import type { ProductBulkPreviewReport } from '@/stores/admin/productStore'

const props = defineProps<{
  show: boolean
  /** What the action will do, e.g. "Set brand to 'Shapla'". */
  title: string
  report: ProductBulkPreviewReport | null
  busy: boolean
}>()
const emit = defineEmits<{ close: []; apply: [] }>()

const actionLabel = (report: ProductBulkPreviewReport | null): string => {
  if (!report) return ''
  return report.dryRun ? 'Preview — nothing changed yet' : 'Applied'
}
</script>

<template>
  <FormModal
    :show="props.show"
    :title="props.report?.dryRun ? 'Preview Bulk Change' : 'Bulk Change Result'"
    size="lg"
    @close="emit('close')"
    @submit="props.report?.dryRun ? emit('apply') : emit('close')"
  >
    <div class="space-y-4">
      <p class="text-sm font-medium text-gray-900">
        {{ props.title }}
        <span
          v-if="props.report"
          class="ml-2 px-2 py-0.5 rounded text-xs font-medium"
          :class="props.report.dryRun ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'"
        >
          {{ actionLabel(props.report) }}
        </span>
      </p>

      <p v-if="props.busy" class="text-sm text-gray-500">
        {{ props.report ? 'Applying…' : 'Checking…' }}
      </p>

      <template v-else-if="props.report">
        <p class="text-sm text-gray-600">
          {{ props.report.toChange.length }} to change ·
          {{ props.report.unchanged.length }} unchanged ·
          {{ props.report.blocked.length }} blocked
          <span v-if="!props.report.dryRun"> · updated: {{ props.report.updated }}</span>
        </p>

        <div v-if="props.report.blocked.length" class="p-3 bg-red-50 border border-red-200 rounded-lg">
          <p class="text-sm font-medium text-red-800">
            Blocked ({{ props.report.blocked.length }}) — the whole request is refused while any row is blocked
          </p>
          <ul class="mt-1 space-y-1 text-sm text-red-700 list-disc list-inside">
            <li v-for="row in props.report.blocked" :key="row.id">
              {{ row.name }}
              <span v-if="row.reason || row.message">
                — <span v-if="row.reason">{{ row.reason }}</span>
                <span v-if="row.message">{{ row.reason ? ': ' : '' }}{{ row.message }}</span>
              </span>
            </li>
          </ul>
        </div>

        <div v-if="props.report.toChange.length" class="p-3 bg-green-50 border border-green-200 rounded-lg">
          <p class="text-sm font-medium text-green-800">Will change ({{ props.report.toChange.length }})</p>
          <ul class="mt-1 space-y-0.5 text-sm text-green-700 list-disc list-inside">
            <li v-for="row in props.report.toChange" :key="row.id">
              {{ row.name }}
              <span v-if="row.detail" class="text-green-600">— currently {{ row.detail }}</span>
            </li>
          </ul>
        </div>

        <div v-if="props.report.unchanged.length" class="p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <p class="text-sm font-medium text-gray-700">Unchanged ({{ props.report.unchanged.length }})</p>
          <ul class="mt-1 space-y-0.5 text-sm text-gray-500 list-disc list-inside">
            <li v-for="row in props.report.unchanged" :key="row.id">{{ row.name }}</li>
          </ul>
        </div>

        <p
          v-if="!props.report.toChange.length && !props.report.unchanged.length && !props.report.blocked.length"
          class="text-sm text-gray-500"
        >
          Nothing to do for this selection.
        </p>
      </template>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="props.busy || !props.report || (props.report.dryRun && !props.report.toChange.length)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {{ props.busy ? 'Working…' : props.report?.dryRun ? 'Apply' : 'Done' }}
      </button>
    </template>
  </FormModal>
</template>
