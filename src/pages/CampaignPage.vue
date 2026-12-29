<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useCampaignsStore } from '@/stores/campaigns'
import ProductCard from '@/components/product/ProductCard.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import CampaignBannerStrip from '@/components/campaign/CampaignBannerStrip.vue'

const route = useRoute()
const campaignsStore = useCampaignsStore()

const slug = computed(() => String(route.params.slug || ''))

const campaign = computed(() => campaignsStore.current)
const products = computed(() => campaignsStore.products)
const banners = computed(() => campaignsStore.banners)

const discountLabel = computed(() => {
  const current = campaign.value
  if (!current) return ''
  return current.discount_type === 'PERCENTAGE'
    ? `${Number(current.discount_value)}% off`
    : `৳${Number(current.discount_value)} off`
})

// The public landing answers only while the campaign runs (404 before the
// start and after the end/cancel), so the copy describes the state the
// backend just served — never a phase computed from the dates here.
const phaseLabel = computed(() => {
  const current = campaign.value
  if (!current) return ''
  return current.ends_at ? 'On now · limited-time campaign' : 'On now · runs until further notice'
})

// The countdown is measured from the backend `server_time` (the phase itself is
// never computed client-side: the public endpoint 404s once the campaign is over).
const remainingMs = ref(0)
let timer: number | null = null
let reloadedAfterEnd = false

const countdownText = computed(() => {
  const total = remainingMs.value
  if (total <= 0) return ''
  const days = Math.floor(total / 86400000)
  const hours = Math.floor((total % 86400000) / 3600000)
  const minutes = Math.floor((total % 3600000) / 60000)
  const seconds = Math.floor((total % 60000) / 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return days > 0
    ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
    : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
})

function stopTimer(): void {
  if (timer !== null) {
    window.clearInterval(timer)
    timer = null
  }
}

function startCountdown(): void {
  stopTimer()
  remainingMs.value = 0

  const current = campaign.value
  if (!current?.ends_at || !current.server_time) return
  const endAt = Date.parse(current.ends_at)
  const serverNow = Date.parse(current.server_time)
  if (Number.isNaN(endAt) || Number.isNaN(serverNow)) return
  const loadedAt = Date.now()

  const tick = () => {
    remainingMs.value = Math.max(0, endAt - serverNow - (Date.now() - loadedAt))
    if (remainingMs.value <= 0) {
      stopTimer()
      // The window closed while the page was open: the backend decides the
      // state, so ask it again (it 404s once the campaign is over).
      if (!reloadedAfterEnd) {
        reloadedAfterEnd = true
        void campaignsStore.fetchCampaign(slug.value)
      }
    }
  }

  tick()
  timer = window.setInterval(tick, 1000)
}

function formatDate(value: string | null): string {
  return value
    ? new Date(value).toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
    : ''
}

function load(): void {
  reloadedAfterEnd = false
  void campaignsStore.fetchCampaign(slug.value)
}

watch(() => campaignsStore.current, current => {
  if (current) startCountdown()
})

watch(slug, load)

onMounted(load)

onUnmounted(() => {
  stopTimer()
  campaignsStore.resetCurrent()
})
</script>

<template>
  <div>
    <div v-if="campaignsStore.loading && !campaign" class="py-24 text-center text-gray-500">
      Loading campaign…
    </div>

    <div v-else-if="campaignsStore.notFound" class="py-24">
      <div class="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div class="w-16 h-16 mx-auto mb-6 bg-gray-100 rounded-full flex items-center justify-center">
          <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 class="text-3xl font-bold text-gray-900 mb-4">Campaign not available</h1>
        <p class="text-gray-500 mb-8">
          This campaign has not started yet, has ended, or the link is out of date.
          Browse the store to see what is on now.
        </p>
        <div class="flex flex-wrap justify-center gap-4">
          <RouterLink to="/products">
            <BaseButton size="lg">Browse Products</BaseButton>
          </RouterLink>
          <RouterLink to="/">
            <BaseButton size="lg" variant="outline">Back to Home</BaseButton>
          </RouterLink>
        </div>
      </div>
    </div>

    <div v-else-if="campaign">
      <section class="bg-gradient-to-r from-primary-800 to-primary-900 text-white">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
          <p class="text-xs font-semibold uppercase tracking-wider text-gold-400">
            {{ phaseLabel }}
          </p>
          <h1 class="text-3xl md:text-5xl font-bold mt-2 mb-4">
            {{ campaign.name }}
          </h1>
          <p v-if="campaign.description" class="text-lg text-primary-200 max-w-2xl mb-6">
            {{ campaign.description }}
          </p>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span class="px-3 py-1 text-sm font-semibold rounded-full bg-gold-500 text-primary-900">
              {{ discountLabel }}
            </span>
            <span v-if="countdownText" class="text-sm text-primary-200">
              Ends in <span class="font-semibold text-white tabular-nums">{{ countdownText }}</span>
            </span>
            <span v-if="campaign.start_at" class="text-sm text-primary-200">
              Started {{ formatDate(campaign.start_at) }}
            </span>
            <span v-if="campaign.ends_at" class="text-sm text-primary-200">
              Ends {{ formatDate(campaign.ends_at) }}
            </span>
          </div>
        </div>
      </section>

      <CampaignBannerStrip :banners="banners" />

      <section class="py-16 bg-gray-50">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between mb-8">
            <h2 class="text-2xl md:text-3xl font-bold text-gray-900">
              Campaign Products
            </h2>
            <span class="text-sm text-gray-500">
              {{ products.length }} product{{ products.length === 1 ? '' : 's' }}
            </span>
          </div>

          <div v-if="products.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <ProductCard
              v-for="product in products"
              :key="product.id"
              :product="product"
            />
          </div>

          <EmptyState
            v-else
            title="No products are available in this campaign right now."
          />
        </div>
      </section>
    </div>

    <div v-else-if="campaignsStore.error" class="py-24">
      <div class="max-w-xl mx-auto px-4 sm:px-6 lg:px-8">
        <ErrorState
          :message="campaignsStore.error"
          retry-label="Try Again"
          @retry="load"
        />
      </div>
    </div>
  </div>
</template>
