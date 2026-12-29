<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { bannersApi, placementsApi } from '@/api/banners'
import type { BannerDisplay, BannerPlacement } from '@/api/types'
import BannerCard from '@/components/home/BannerCard.vue'

const props = withDefaults(defineProps<{
  /** Preferred placement code for the home banners (see the placements API). */
  placementCode?: string
}>(), {
  placementCode: 'home-hero'
})

const banners = ref<BannerDisplay[]>([])

/**
 * The home placement: the preferred code first, else the first active
 * placement that names the home page. Placements are free-form, so the strip
 * stays hidden rather than guessing when nothing matches.
 */
function pickHomePlacement(rows: BannerPlacement[]): BannerPlacement | null {
  const wanted = props.placementCode.trim().toLowerCase()
  const exact = rows.find(row => row.code.trim().toLowerCase() === wanted)
  if (exact) return exact
  return rows.find(row => /home/i.test(`${row.code} ${row.name}`)) ?? null
}

/** `is_active` and the `start_at`/`end_at` window decide what may show; absent values mean "no restriction". */
function isVisible(banner: BannerDisplay, now: number): boolean {
  if (banner.is_active === false) return false
  const startAt = banner.start_at ? Date.parse(banner.start_at) : NaN
  const endAt = banner.end_at ? Date.parse(banner.end_at) : NaN
  if (!Number.isNaN(startAt) && now < startAt) return false
  if (!Number.isNaN(endAt) && now >= endAt) return false
  return true
}

onMounted(async () => {
  try {
    const placementPage = await placementsApi.list({ is_active: true, page_size: 100 })
    const placement = pickHomePlacement(placementPage.results ?? [])
    if (!placement) return

    const rows = await bannersApi.listPublic({ placement: placement.id, is_active: true, page_size: 50 })
    banners.value = rows
      .filter(row => isVisible(row, Date.now()))
      .sort((a, b) => a.display_order - b.display_order)
  } catch {
    // A banner problem must never break the home page: the strip stays hidden.
    banners.value = []
  }
})
</script>

<template>
  <section v-if="banners.length > 0" class="bg-white pb-12">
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
