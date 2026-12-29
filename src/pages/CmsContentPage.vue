<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CmsPageView from '@/components/cms/CmsPageView.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { useCmsStore } from '@/stores/cms'

/**
 * Catch-all CMS content page: resolves the route path against
 * `GET /api/v1/cms/public/pages/?path=` and renders the page's sections.
 * Unknown, unpublished or archived paths render a clean 404 state; every
 * static route keeps precedence over this catch-all.
 */
const route = useRoute()
const cms = useCmsStore()

const path = computed(() => route.path)
const state = computed(() => cms.pageState(path.value))
const page = computed(() => cms.page(path.value))

watch(
  path,
  value => {
    void cms.fetchPage(value)
  },
  { immediate: true }
)

watch(
  page,
  value => {
    document.title = value ? value.seo_title || value.title : 'Page not found'
  },
  { immediate: true }
)
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
    <div v-if="state === 'loading' || state === 'idle'" class="flex items-center justify-center py-24">
      <svg class="animate-spin h-8 w-8 text-primary-600" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
    </div>

    <CmsPageView v-else-if="state === 'ready' && page" :title="page.title" :sections="page.sections" />

    <ErrorState
      v-else-if="state === 'error'"
      class="max-w-xl mx-auto"
      message="We couldn't load this page. Check your connection and try again."
      @retry="cms.fetchPage(path)"
    />

    <div v-else class="text-center py-24">
      <p class="text-6xl font-bold text-primary-200">404</p>
      <h1 class="mt-4 text-2xl font-bold text-gray-900">Page not found</h1>
      <p class="mt-2 text-gray-600">
        The page you are looking for does not exist, is unpublished, or has been archived.
      </p>
      <RouterLink
        to="/"
        class="mt-6 inline-block px-5 py-2.5 bg-primary-700 text-white font-medium rounded-lg hover:bg-primary-800 transition-colors"
      >
        Back to home
      </RouterLink>
    </div>
  </div>
</template>
