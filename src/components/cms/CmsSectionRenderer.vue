<script setup lang="ts">
import CmsSectionBlockView from './CmsSectionBlockView.vue'
import type { CmsResolvedSectionRow } from '@/api/types'

/**
 * Renders a page's resolved composition: one block per entry of each row's
 * `content` (global rows arrive with the referenced section's blocks
 * already resolved).
 */
defineProps<{
  sections: CmsResolvedSectionRow[]
  showNames?: boolean
}>()

function blocksOf(row: CmsResolvedSectionRow): Array<{ type?: unknown; value?: unknown }> {
  return (row.content ?? []).map(entry => ({ type: entry?.type, value: entry?.value }))
}
</script>

<template>
  <div class="space-y-10">
    <section v-for="(row, index) in sections" :key="`${row.name}-${index}`">
      <p v-if="showNames" class="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
        {{ row.name }} <span v-if="row.source === 'global'">(global section #{{ row.global_section }})</span>
      </p>
      <div v-if="blocksOf(row).length > 0" class="space-y-6">
        <CmsSectionBlockView v-for="(block, blockIndex) in blocksOf(row)" :key="blockIndex" :block="block" />
      </div>
    </section>
  </div>
</template>
