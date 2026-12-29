<script setup lang="ts">
import type { BannerDisplay } from '@/api/types'
import BannerCard from '@/components/home/BannerCard.vue'

defineProps<{
  /** The campaign's linked banners, in link order. */
  banners: BannerDisplay[]
}>()
</script>

<template>
  <section v-if="banners.length > 0" class="bg-white py-12">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div
        class="grid grid-cols-1 gap-4 md:gap-6"
        :class="banners.length > 1 ? 'md:grid-cols-2 lg:grid-cols-3' : ''"
      >
        <BannerCard
          v-for="banner in banners"
          :key="banner.id"
          :banner="banner"
          :hero="banners.length === 1"
        />
      </div>
    </div>
  </section>
</template>
