<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type {
  BlogCategoryCount,
  BlogMostViewedPost,
  BlogPostListItem,
  BlogTagCount
} from '@/api/types'

withDefaults(
  defineProps<{
    categories?: BlogCategoryCount[]
    tags?: BlogTagCount[]
    recent?: BlogPostListItem[]
    mostViewed?: BlogMostViewedPost[]
  }>(),
  {
    categories: () => [],
    tags: () => [],
    recent: () => [],
    mostViewed: () => []
  }
)

function postDate(value: string | null, fallback: string): string {
  const date = value || fallback
  return date ? new Date(date).toLocaleDateString() : ''
}
</script>

<template>
  <aside class="space-y-8">
    <section v-if="categories.length" class="bg-white rounded-xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">Categories</h3>
      <ul class="space-y-2">
        <li v-for="category in categories" :key="category.id">
          <RouterLink
            :to="{ name: 'blog', query: { category: category.slug } }"
            class="flex items-center justify-between text-sm text-gray-600 hover:text-primary-700"
          >
            <span>{{ category.name }}</span>
            <span class="text-xs text-gray-400">{{ category.blog_post_count }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section v-if="tags.length" class="bg-white rounded-xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">Tags</h3>
      <div class="flex flex-wrap gap-2">
        <RouterLink
          v-for="tag in tags"
          :key="tag.id"
          :to="{ name: 'blog', query: { tag: tag.slug } }"
          class="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full hover:bg-primary-50 hover:text-primary-700"
        >
          #{{ tag.name }}
        </RouterLink>
      </div>
    </section>

    <section v-if="recent.length" class="bg-white rounded-xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">Recent Posts</h3>
      <ul class="space-y-4">
        <li v-for="item in recent" :key="item.id">
          <RouterLink
            :to="{ name: 'blog-post', params: { slug: item.slug } }"
            class="group flex gap-3"
          >
            <img
              v-if="item.featured_image"
              :src="item.featured_image"
              :alt="item.featured_image_alt_text || item.title"
              class="w-14 h-14 rounded-lg object-cover bg-gray-100 flex-shrink-0"
              loading="lazy"
              decoding="async"
            />
            <div>
              <p class="text-sm font-medium text-gray-900 group-hover:text-primary-700 line-clamp-2">
                {{ item.title }}
              </p>
              <p class="text-xs text-gray-500 mt-1">{{ postDate(item.published_at, item.created_at) }}</p>
            </div>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section v-if="mostViewed.length" class="bg-white rounded-xl shadow-sm p-5">
      <h3 class="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-4">Most Viewed</h3>
      <ul class="space-y-3">
        <li v-for="(item, index) in mostViewed" :key="item.id" class="flex items-start gap-3">
          <span class="text-sm font-semibold text-gray-300 w-5 text-right">{{ index + 1 }}</span>
          <div>
            <RouterLink
              :to="{ name: 'blog-post', params: { slug: item.slug } }"
              class="text-sm font-medium text-gray-900 hover:text-primary-700 line-clamp-2"
            >
              {{ item.name }}
            </RouterLink>
            <p class="text-xs text-gray-500 mt-0.5">{{ item.view_count }} view{{ item.view_count === 1 ? '' : 's' }}</p>
          </div>
        </li>
      </ul>
    </section>
  </aside>
</template>
