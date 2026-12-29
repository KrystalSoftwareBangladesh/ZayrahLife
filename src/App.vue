<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import PageLayout from '@/components/layout/PageLayout.vue'
import { useTheme } from '@/composables/useTheme'
import { useVisitorPresence } from '@/composables/useVisitorPresence'

const route = useRoute()
const isAdminRoute = computed(() => route.path.startsWith('/admin'))
const { initTheme } = useTheme()

initTheme()

// Visitor presence heartbeat (issue #118): storefront routes only.
const { start: startPresence, stop: stopPresence } = useVisitorPresence()
watch(
  isAdminRoute,
  isAdmin => {
    if (isAdmin) stopPresence()
    else startPresence()
  },
  { immediate: true }
)
</script>

<template>
  <PageLayout v-if="!isAdminRoute">
    <router-view />
  </PageLayout>
  <router-view v-else />
</template>
