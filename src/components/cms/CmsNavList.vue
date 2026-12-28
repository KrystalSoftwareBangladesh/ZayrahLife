<script setup lang="ts">
import CmsNavLink from './CmsNavLink.vue'
import type { CmsPublicNavNode } from '@/api/types'

/** A CMS navigation tree (nested nodes) as plain `ul`/`li` markup. */
defineProps<{
  nodes: CmsPublicNavNode[]
  listClass?: string
  itemClass?: string
  linkClass?: string
}>()
</script>

<template>
  <ul :class="listClass">
    <li v-for="node in nodes" :key="node.id" :class="itemClass">
      <CmsNavLink :node="node" :class="linkClass" />
      <CmsNavList
        v-if="node.children && node.children.length > 0"
        :nodes="node.children"
        :list-class="listClass"
        :item-class="itemClass"
        :link-class="linkClass"
      />
    </li>
  </ul>
</template>
