<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { BannerDisplay } from '@/api/types'

const props = withDefaults(defineProps<{
  banner: BannerDisplay
  /** Full-width hero presentation for a lone banner. */
  hero?: boolean
}>(), {
  hero: false
})

/** In-app destinations route through the router; everything else is a plain link. */
function isInternalLink(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//')
}

const altText = computed(() => props.banner.title || props.banner.subtitle || 'Promotion')
const hasLink = computed(() => Boolean(props.banner.cta_url && props.banner.cta_text))
</script>

<template>
  <article
    class="relative overflow-hidden rounded-xl bg-primary-900 group"
    :class="hero ? 'aspect-[16/7] md:aspect-[21/9]' : 'aspect-[4/3]'"
  >
    <picture v-if="banner.image">
      <source
        v-if="banner.mobile_image"
        media="(max-width: 767px)"
        :srcset="banner.mobile_image"
      />
      <img
        :src="banner.image"
        :alt="altText"
        class="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        :loading="hero ? 'eager' : 'lazy'"
        :fetchpriority="hero ? 'high' : undefined"
        :decoding="hero ? undefined : 'async'"
      />
    </picture>
    <div class="absolute inset-0 bg-gradient-to-t from-primary-900/80 via-primary-900/20 to-transparent"></div>

    <div class="relative h-full flex flex-col justify-end p-6 md:p-8">
      <h3
        v-if="banner.title"
        class="text-white font-bold"
        :class="hero ? 'text-2xl md:text-4xl' : 'text-lg md:text-xl'"
      >
        {{ banner.title }}
      </h3>
      <p
        v-if="banner.subtitle"
        class="mt-2 text-primary-100"
        :class="hero ? 'text-base md:text-lg max-w-2xl' : 'text-sm'"
      >
        {{ banner.subtitle }}
      </p>
      <div v-if="hasLink" class="mt-4">
        <RouterLink
          v-if="isInternalLink(banner.cta_url)"
          :to="banner.cta_url"
          class="inline-flex items-center px-4 py-2 rounded-lg bg-gold-500 text-primary-900 text-sm font-semibold hover:bg-gold-400 transition-colors"
        >
          {{ banner.cta_text }}
        </RouterLink>
        <a
          v-else
          :href="banner.cta_url"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center px-4 py-2 rounded-lg bg-gold-500 text-primary-900 text-sm font-semibold hover:bg-gold-400 transition-colors"
        >
          {{ banner.cta_text }}
        </a>
      </div>
    </div>
  </article>
</template>
