<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import { useCategoryStore } from '@/stores/admin/categoryStore'
import type { CategoryBulkDeleteResponse, CategoryBulkDeleteSkipped } from '@/api/types'

const props = defineProps<{
  show: boolean
  /** Selected rows; the ids are the bulk-delete request ids. */
  targets: Array<{ id: number; name: string }>
}>()
const emit = defineEmits<{ close: []; applied: [] }>()

const categoryStore = useCategoryStore()

const stage = ref<'preview' | 'applied'>('preview')

const report = computed(() => categoryStore.bulkDeleteReport)
const ids = computed(() => props.targets.map(target => target.id))

/** Human-readable "reason: explanation" lines of one skipped row. */
function reasonLines(skipped: CategoryBulkDeleteSkipped): string[] {
  return Object.entries(skipped.reasons).map(([reason, message]) =>
    message && message !== reason ? `${reason}: ${message}` : reason
  )
}

async function runPreview(): Promise<void> {
  stage.value = 'preview'
  categoryStore.clearBulkDeleteReport()
  categoryStore.clearError()
  if (ids.value.length > 0) {
    await categoryStore.previewBulkDelete(ids.value)
  }
}

watch(
  () => props.show,
  visible => {
    if (visible) void runPreview()
  }
)

const handleConfirm = async (): Promise<void> => {
  if (stage.value === 'applied') {
    emit('close')
    return
  }

  const applied = await categoryStore.applyBulkDelete(ids.value)
  if (applied) {
    stage.value = 'applied'
    emit('applied')
  }
}

const summaryFor = (current: CategoryBulkDeleteResponse | null): string => {
  if (!current) return ''
  if (current.dry_run) return `Would delete ${current.deleted_count}, skip ${current.skipped_count}`
  return `Deleted ${current.deleted_count}, skipped ${current.skipped_count}`
}
</script>

<template>
  <FormModal
    :show="props.show"
    :title="stage === 'applied' ? 'Bulk Delete Result' : 'Preview Bulk Delete'"
    size="lg"
    @close="emit('close')"
    @submit="handleConfirm"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-500">
        {{ props.targets.length }} selected ·
        featured categories and categories that still hold products, subcategories, blog posts,
        suppliers or builder steps are skipped and reported with every reason.
      </p>

      <div v-if="categoryStore.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
        {{ categoryStore.error }}
      </div>

      <p v-if="categoryStore.bulkBusy" class="text-sm text-gray-500">
        {{ stage === 'preview' ? 'Checking…' : 'Deleting…' }}
      </p>

      <template v-else-if="report">
        <p class="text-sm font-medium text-gray-900">
          {{ summaryFor(report) }}
          <span
            class="ml-2 px-2 py-0.5 rounded text-xs font-medium"
            :class="report.dry_run ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'"
          >
            {{ report.dry_run ? 'Preview — nothing deleted yet' : 'Applied' }}
          </span>
        </p>

        <div v-if="report.deleted.length" class="p-3 bg-green-50 border border-green-200 rounded-lg">
          <p class="text-sm font-medium text-green-800">
            {{ report.dry_run ? 'Will be deleted' : 'Deleted' }} ({{ report.deleted_count }})
          </p>
          <ul class="mt-1 space-y-0.5 text-sm text-green-700 list-disc list-inside">
            <li v-for="item in report.deleted" :key="item.id">{{ item.name }}</li>
          </ul>
        </div>

        <div v-if="report.skipped.length" class="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p class="text-sm font-medium text-yellow-800">Skipped ({{ report.skipped_count }})</p>
          <ul class="mt-1 space-y-1 text-sm text-yellow-800 list-disc list-inside">
            <li v-for="item in report.skipped" :key="item.id">
              {{ item.name }}
              <span class="text-yellow-700">— {{ reasonLines(item).join(' · ') }}</span>
            </li>
          </ul>
        </div>

        <div v-if="report.not_found.length" class="p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <p class="text-sm font-medium text-gray-700">Not found ({{ report.not_found.length }})</p>
          <p class="mt-1 text-sm text-gray-500 font-mono">{{ report.not_found.join(', ') }}</p>
        </div>

        <p v-if="!report.deleted.length && !report.skipped.length && !report.not_found.length" class="text-sm text-gray-500">
          Nothing to delete for this selection.
        </p>
      </template>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="categoryStore.bulkBusy || (stage === 'preview' && !report)"
        class="px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        :class="stage === 'applied' ? 'bg-primary-600 hover:bg-primary-700' : 'bg-red-600 hover:bg-red-700'"
      >
        {{ categoryStore.bulkBusy ? 'Working…' : stage === 'applied' ? 'Done' : `Delete ${props.targets.length} categor${props.targets.length === 1 ? 'y' : 'ies'}` }}
      </button>
    </template>
  </FormModal>
</template>
