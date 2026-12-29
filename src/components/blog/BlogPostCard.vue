<script setup lang="ts">
import { formatDate } from '@/utils/format'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { BlogPostListItem } from '@/api/types'

const props = defineProps<{ post: BlogPostListItem }>()

const postLink = computed(() => ({ name: 'blog-post', params: { slug: props.post.slug } }))

const formattedDate = computed(() => {
  const value = props.post.published_at || props.post.created_at
  return formatDate(value)
})
</script>

<template>
  <article
    class="bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow flex flex-col"
  >
    <RouterLink :to="postLink" class="block aspect-[16/10] overflow-hidden bg-gray-100">
      <img
        v-if="post.featured_image"
        :src="post.featured_image"
        :alt="post.featured_image_alt_text || post.title"
        class="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
        loading="lazy"
        decoding="async"
      />
      <div v-else class="w-full h-full flex items-center justify-center text-4xl text-gray-300">
        <svg class="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.5"
            d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"
          />
        </svg>
      </div>
    </RouterLink>

    <div class="p-5 flex flex-col flex-1">
      <div v-if="post.categories.length" class="flex flex-wrap gap-2 mb-3">
        <RouterLink
          v-for="category in post.categories.slice(0, 2)"
          :key="category.id"
          :to="{ name: 'blog', query: { category: category.slug } }"
          class="text-xs font-medium text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full hover:bg-primary-100"
          @click.stop
        >
          {{ category.name }}
        </RouterLink>
      </div>

      <h2 class="text-lg font-semibold text-gray-900 mb-2 line-clamp-2">
        <RouterLink :to="postLink" class="hover:text-primary-700">
          {{ post.title }}
        </RouterLink>
      </h2>

      <p v-if="post.card_summary" class="text-sm text-gray-600 mb-4 line-clamp-3">
        {{ post.card_summary }}
      </p>

      <div class="mt-auto flex items-center justify-between text-xs text-gray-500">
        <span>{{ formattedDate }}</span>
        <RouterLink :to="postLink" class="font-medium text-primary-600 hover:text-primary-700">
          Read more →
        </RouterLink>
      </div>
    </div>
  </article>
</template>
