<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { categoriesApi } from '@/api/categories'
import type { FeaturedCategory } from '@/api/types'

// issue #171: the admin-curated featured strip of the home page, backed by
// `GET /api/v1/categories/featured/` ({ id, name, slug, featured_icon }).
// The endpoint is public (it answers anonymously), so no store is involved —
// the strip is home-page only and self-loads once on mount.
const featured = ref<FeaturedCategory[]>([])

onMounted(async () => {
  try {
    featured.value = await categoriesApi.featuredList()
  } catch {
    // The strip is an enhancement surface: any failure renders nothing at
    // all (the accepted empty state), never a broken section.
    featured.value = []
  }
})

/** Graceful placeholder when an entry carries no uploaded icon. */
const initial = (name: string): string => name.trim().charAt(0).toUpperCase() || '?'
</script>

<template>
  <section v-if="featured.length > 0" class="py-16 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <h2 class="text-2xl md:text-3xl font-bold text-gray-900 mb-8 text-center">
        Shop by Category
      </h2>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
        <RouterLink
          v-for="category in featured"
          :key="category.id"
          :to="{ name: 'products', query: { categories: String(category.id) } }"
          class="bg-gray-50 rounded-xl p-6 text-center hover:bg-primary-50 transition-colors group border border-transparent hover:border-primary-200"
        >
          <!-- Fixed-size icon slot: uploaded icons vary in aspect, so the
               tile never changes height while they load. -->
          <span class="block w-16 h-16 mx-auto mb-3 rounded-full bg-white shadow-sm overflow-hidden">
            <img
              v-if="category.featured_icon"
              :src="category.featured_icon"
              :alt="category.name"
              width="64"
              height="64"
              loading="lazy"
              decoding="async"
              class="w-full h-full object-cover"
            />
            <span
              v-else
              class="w-full h-full flex items-center justify-center text-2xl font-semibold text-primary-700"
              aria-hidden="true"
            >
              {{ initial(category.name) }}
            </span>
          </span>
          <h3 class="font-semibold text-gray-900 group-hover:text-primary-700">{{ category.name }}</h3>
        </RouterLink>
      </div>
    </div>
  </section>
</template>
