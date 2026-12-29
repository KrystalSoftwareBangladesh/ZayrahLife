<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useCampaignsStore } from '@/stores/campaigns'
import ProductCard from '@/components/product/ProductCard.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import CampaignBannerStrip from '@/components/campaign/CampaignBannerStrip.vue'
import { useCampaignCountdown } from '@/composables/useCampaignCountdown'
import { applyPageSeo, resetPageSeo } from '@/utils/seo'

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

// The countdown comes from the shared composable (issue #188) and is
// measured from the backend `server_time` (the phase itself is never
// computed client-side: the public endpoint 404s once the campaign is over).
let reloadedAfterEnd = false

const { countdownText } = useCampaignCountdown(
  computed(() =>
    campaign.value
      ? { endsAt: campaign.value.ends_at, serverTime: campaign.value.server_time }
      : null
  ),
  {
    onElapsed: () => {
      // The window closed while the page was open: the backend decides the
      // state, so ask it again (it 404s once the campaign is over).
      if (!reloadedAfterEnd) {
        reloadedAfterEnd = true
        void campaignsStore.fetchCampaign(slug.value)
      }
    }
  }
)

// ── Sharing & meta (issue #188) ─────────────────────────────────
// The pageSeo convention fills the head tags share previews read:
// title, description, Open Graph (incl. og:image from the campaign's
// first banner) and the canonical URL.

function absoluteUrl(path: string): string {
  return path.startsWith('http') ? path : `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`
}

const firstBannerImage = computed(() => banners.value[0]?.image ?? null)

watch(
  [campaign, firstBannerImage],
  ([current, image]) => {
    if (!current) return
    applyPageSeo({
      title: `${current.name} | ZayrahLife`,
      description:
        current.description?.trim() ||
        `${current.name} — a limited-time campaign at ZayrahLife. ${discountLabel.value}.`,
      image: absoluteUrl(image || '/logo.png'),
      url: absoluteUrl(`/campaign/${current.slug}`),
      type: 'website'
    })
  },
  { immediate: true }
)

const shareUrl = computed(() =>
  campaign.value ? absoluteUrl(`/campaign/${campaign.value.slug}`) : absoluteUrl('/campaign')
)
const shareText = computed(() =>
  campaign.value ? `${campaign.value.name} — ${discountLabel.value} at ZayrahLife` : 'ZayrahLife campaign'
)

const copied = ref(false)

async function copyShareLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    // Clipboard unavailable (insecure context); the share links still work.
  }
}

const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

function nativeShare(): void {
  void navigator
    .share({ title: document.title, text: shareText.value, url: shareUrl.value })
    .catch(() => {
      // The user dismissed the share sheet.
    })
}

const whatsappShareUrl = computed(
  () => `https://wa.me/?text=${encodeURIComponent(`${shareText.value} ${shareUrl.value}`)}`
)
const facebookShareUrl = computed(
  () => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl.value)}`
)
const xShareUrl = computed(
  () => `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl.value)}&text=${encodeURIComponent(shareText.value)}`
)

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

watch(slug, load)

onMounted(load)

onUnmounted(() => {
  resetPageSeo()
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

          <!-- Share (issue #188): copy/native share plus the usual share links;
               the OG/meta tags above drive the unfurled previews. -->
          <div class="mt-8 flex flex-wrap items-center gap-3">
            <span class="text-xs font-semibold uppercase tracking-wider text-primary-300">Share</span>
            <button
              type="button"
              class="px-3 py-1.5 text-sm rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
              @click="copyShareLink"
            >
              {{ copied ? 'Link copied' : 'Copy link' }}
            </button>
            <button
              v-if="canNativeShare"
              type="button"
              class="px-3 py-1.5 text-sm rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
              @click="nativeShare"
            >
              Share…
            </button>
            <a
              :href="whatsappShareUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="px-3 py-1.5 text-sm rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              WhatsApp
            </a>
            <a
              :href="facebookShareUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="px-3 py-1.5 text-sm rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              Facebook
            </a>
            <a
              :href="xShareUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="px-3 py-1.5 text-sm rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              X
            </a>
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
