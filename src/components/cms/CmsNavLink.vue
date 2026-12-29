<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { CmsPublicNavNode } from '@/api/types'

/** One navigation node: a router link for internal URLs, an anchor otherwise. */
const props = defineProps<{ node: CmsPublicNavNode }>()

const internal = computed(
  () => !props.node.open_in_new_tab && props.node.url.startsWith('/') && !props.node.url.startsWith('//')
)
</script>

<template>
  <RouterLink v-if="internal" :to="node.url">
    <slot>{{ node.label }}</slot>
  </RouterLink>
  <a v-else :href="node.url" :target="node.open_in_new_tab ? '_blank' : undefined" :rel="node.open_in_new_tab ? 'noopener' : undefined">
    <slot>{{ node.label }}</slot>
  </a>
</template>
