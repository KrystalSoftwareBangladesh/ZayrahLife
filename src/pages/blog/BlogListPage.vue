<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBlogStore } from '@/stores/blog'
import { applyPageSeo, resetPageSeo } from '@/pages/blog/pageSeo'
import BaseButton from '@/components/common/BaseButton.vue'
import BlogPostCard from '@/components/blog/BlogPostCard.vue'
import BlogSidebar from '@/components/blog/BlogSidebar.vue'

const route = useRoute()
const router = useRouter()
const blogStore = useBlogStore()

function queryString(value: unknown): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' && raw !== '' ? raw : null
}

const activeCategory = computed(() => queryString(route.query.category))
const activeTag = computed(() => queryString(route.query.tag))
const hasRows = computed(() => blogStore.posts.length > 0)
const hasFilter = computed(() => Boolean(activeCategory.value || activeTag.value))

const applyRouteQuery = () => {
  return blogStore.loadPosts({
    categorySlug: queryString(route.query.category),
    tagSlug: queryString(route.query.tag),
    page: Number(queryString(route.query.page)) || 1
  })
}

const goToPage = (page: number) => {
  router.push({ name: 'blog', query: { ...route.query, page: String(page) } })
}

const clearFilters = () => {
  router.push({ name: 'blog' })
}

onMounted(() => {
  applyPageSeo({
    title: 'Blog | ZayrahLife',
    description: 'Guides, news and stories from ZayrahLife',
    type: 'website'
  })
  void blogStore.loadSidebar()
  void applyRouteQuery()
})

onBeforeUnmount(resetPageSeo)

// The URL is the single source of truth: category/tag filters and the page
// number are read back here on every query change (or link into the page).
watch(
  () => [route.query.category, route.query.tag, route.query.page],
  () => {
    void applyRouteQuery()
  }
)
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-gray-900 mb-2">Blog</h1>
      <p class="text-gray-500">Guides, news and stories from ZayrahLife</p>
    </div>

    <div class="flex flex-col lg:flex-row gap-8">
      <div class="flex-1">
        <div
          v-if="hasFilter"
          class="flex flex-wrap items-center gap-2 mb-6 text-sm"
        >
          <span class="text-gray-500">Filtered by</span>
          <span
            v-if="activeCategory"
            class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 text-primary-700 font-medium"
          >
            category: {{ activeCategory }}
            <button class="hover:text-primary-900" @click="clearFilters">×</button>
          </span>
          <span
            v-if="activeTag"
            class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 text-primary-700 font-medium"
          >
            #{{ activeTag }}
            <button class="hover:text-primary-900" @click="clearFilters">×</button>
          </span>
        </div>

        <div v-if="blogStore.error && !hasRows" class="text-center py-16">
          <p class="text-gray-500 mb-4">{{ blogStore.error }}</p>
          <BaseButton variant="outline" @click="applyRouteQuery">Try Again</BaseButton>
        </div>

        <div v-else-if="blogStore.loading && !hasRows" class="text-center py-16">
          <p class="text-gray-500">Loading posts…</p>
        </div>

        <div
          v-else-if="hasRows"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 transition-opacity"
          :class="{ 'opacity-60': blogStore.loading }"
        >
          <BlogPostCard
            v-for="post in blogStore.posts"
            :key="post.id"
            :post="post"
          />
        </div>

        <div v-else class="text-center py-16">
          <p class="text-gray-500 mb-4">
            {{ hasFilter ? 'No posts match this filter.' : 'No posts published yet.' }}
          </p>
          <BaseButton v-if="hasFilter" variant="outline" @click="clearFilters">Clear Filter</BaseButton>
        </div>

        <div v-if="blogStore.totalPages > 1" class="flex items-center justify-center gap-4 mt-8">
          <BaseButton
            variant="outline"
            size="sm"
            :disabled="blogStore.page <= 1 || blogStore.loading"
            @click="goToPage(blogStore.page - 1)"
          >
            Previous
          </BaseButton>
          <span class="text-sm text-gray-500">
            Page {{ blogStore.page }} of {{ blogStore.totalPages }}
          </span>
          <BaseButton
            variant="outline"
            size="sm"
            :disabled="blogStore.page >= blogStore.totalPages || blogStore.loading"
            @click="goToPage(blogStore.page + 1)"
          >
            Next
          </BaseButton>
        </div>
      </div>

      <div class="lg:w-72 flex-shrink-0">
        <BlogSidebar
          :categories="blogStore.categories"
          :tags="blogStore.tags"
          :recent="blogStore.recent"
          :most-viewed="blogStore.mostViewed"
        />
      </div>
    </div>
  </div>
</template>
