<script setup lang="ts">
import CmsSectionRenderer from './CmsSectionRenderer.vue'
import type { CmsResolvedSectionRow } from '@/api/types'

withDefaults(
  defineProps<{
    title: string
    sections: CmsResolvedSectionRow[]
    showSectionNames?: boolean
  }>(),
  { showSectionNames: false }
)
</script>

<template>
  <article class="space-y-10">
    <header>
      <h1 class="text-3xl md:text-4xl font-bold text-gray-900">{{ title }}</h1>
    </header>
    <CmsSectionRenderer :sections="sections" :show-names="showSectionNames" />
    <p v-if="sections.length === 0" class="text-gray-500">
      This page has no sections yet.
    </p>
  </article>
</template>
