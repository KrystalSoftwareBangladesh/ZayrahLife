<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PriceDisplay from '@/components/common/PriceDisplay.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import { useCartStore } from '@/stores/cart'
import { useAuthStore } from '@/stores/auth'
import { useWishlistStore } from '@/stores/wishlist'
import { useRatingSummary } from '@/composables/useRatingSummary'
import type { EmbeddedRatingSummary, ProductImageSource } from '@/api/types'

interface ProductCardVariant {
  id: number
  color: string
  size: string | null
  price: number
  stock: number
}

/** The mapped storefront product shape rendered by the card. */
interface ProductCardProduct extends EmbeddedRatingSummary {
  id: number
  name: string
  images: string[]
  price: number
  stock: number
  originalPrice?: number | null
  discountPercent?: number | null
  categoryName?: string
  outOfStock?: boolean
  upcoming?: boolean
  // issue #175: true when the backend hides the price (upcoming products)
  priceHidden?: boolean
  colors?: string[] | null
  variants?: ProductCardVariant[]
  // issue #151: rendition URLs of `images[i]` for the responsive card image
  imageSources?: ProductImageSource[]
}

const props = defineProps<{ product: ProductCardProduct }>()

const router = useRouter()
const route = useRoute()
const cartStore = useCartStore()

// ── Wishlist heart (issue #107) ─────────────────────────────────
const authStore = useAuthStore()
const wishlistStore = useWishlistStore()
void wishlistStore.ensureLoaded()

const isWishlisted = computed(() => wishlistStore.isWishlisted(props.product.id))
const isWishlistToggling = computed(() => wishlistStore.toggling === props.product.id)

const toggleWishlist = (event: Event) => {
  event.stopPropagation()
  if (!authStore.isAuthenticated) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  void wishlistStore.toggle({ id: props.product.id })
}
// ── End wishlist heart ──────────────────────────────────────────

// Real ratings only: embedded payload fields when present, otherwise the
// session-cached review-summary. `summary` stays null when unknown and the
// star row is not rendered at all — never zeros or placeholder stars.
const { summary: ratingSummary } = useRatingSummary(
  () => props.product.id,
  () => props.product
)

const isLowStock = computed(() => props.product.stock > 0 && props.product.stock <= 5 && !isOutOfStock.value)
const isUpcoming = computed(() => props.product.upcoming === true)
const isOutOfStock = computed(() =>
  props.product.outOfStock === true || (props.product.stock ?? 0) <= 0
)
// issue #175: never render a price the backend hides — upcoming products
// serialize `current_selling_price`/`effective_price` as null and must show
// "Coming Soon" instead of a fabricated price (mapping sets `priceHidden`).
const isPriceHidden = computed(() => props.product.priceHidden === true || isUpcoming.value)
const defaultVariant = computed(() => {
  const variants = props.product.variants || []
  return variants.find(variant => variant.stock > 0) || variants[0] || null
})

// ── Responsive card image (issue #151) ─────────────────────────
// The card slot is CSS-sized (aspect-square grid cell), so the rendition
// set is offered by pixel density: `image_small` for 1x displays and
// `image_medium` for 2x. The backend exposes no rendition widths, so `w`
// descriptors cannot be honest here.
const heroSource = computed<ProductImageSource>(() => {
  const fromPayload = props.product.imageSources?.[0]
  if (fromPayload) return fromPayload
  return {
    url: props.product.images[0] ?? '/logo.png',
    small: null,
    medium: null,
    width: null,
    height: null,
    alt: null
  }
})

const heroSrcset = computed<string | undefined>(() => {
  const source = heroSource.value
  const entries: string[] = []
  if (source.small) entries.push(`${source.small} 1x`)
  if (source.medium) entries.push(`${source.medium} 2x`)
  return entries.length >= 2 ? entries.join(', ') : undefined
})
// ── End responsive card image (issue #151) ─────────────────────

const goToProduct = () => {
  router.push({ name: 'product-detail', params: { id: props.product.id } })
}

const addToCart = (event: Event) => {
  event.stopPropagation()
  if (isOutOfStock.value || isUpcoming.value) return
  const variant = defaultVariant.value
  cartStore.addItem(
    props.product,
    1,
    variant?.color || props.product.colors?.[0] || null,
    variant?.size || null,
    variant?.price || props.product.price,
    variant?.id
  )
}
</script>

<template>
  <div
    class="bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow cursor-pointer group"
    @click="goToProduct"
  >
    <div class="relative aspect-square overflow-hidden bg-gray-100">
      <!-- issue #151: lazy, density-mapped renditions inside a fixed-aspect slot -->
      <img
        :src="heroSource.small || heroSource.medium || heroSource.url"
        :srcset="heroSrcset"
        :alt="heroSource.alt || product.name"
        :width="heroSource.width ?? undefined"
        :height="heroSource.height ?? undefined"
        loading="lazy"
        decoding="async"
        class="block w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
      />
      <div
        v-if="product.originalPrice && !isPriceHidden"
        class="absolute top-3 left-3 px-2 py-1 text-xs font-semibold text-white bg-red-500 rounded-full"
      >
        {{ product.discountPercent ? `SALE -${product.discountPercent}%` : 'SALE' }}
      </div>
      <div
        v-else-if="isUpcoming"
        class="absolute top-3 left-3 px-2 py-1 text-xs font-semibold text-white bg-primary-600 rounded-full"
      >
        Coming Soon
      </div>
      <!-- Wishlist heart (issue #107): top-right; the stock badges moved to the bottom. -->
      <button
        type="button"
        class="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white transition-colors disabled:opacity-60"
        :class="isWishlisted ? 'text-red-500' : 'text-gray-500 hover:text-red-500'"
        :disabled="isWishlistToggling"
        :aria-label="isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'"
        :aria-pressed="isWishlisted"
        @click="toggleWishlist"
      >
        <svg class="w-5 h-5" :fill="isWishlisted ? 'currentColor' : 'none'" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>
      </button>
      <div
        v-if="isOutOfStock && !isUpcoming"
        class="absolute bottom-3 right-3 px-2 py-1 text-xs font-semibold text-white bg-gray-700 rounded-full"
      >
        Out of Stock
      </div>
      <div
        v-else-if="isLowStock"
        class="absolute bottom-3 right-3 px-2 py-1 text-xs font-semibold text-orange-700 bg-orange-100 rounded-full"
      >
        Low Stock
      </div>
    </div>
    
    <div class="p-4">
      <p class="text-sm text-gray-500 mb-1">{{ product.categoryName }}</p>
      <h3 class="font-semibold text-gray-900 mb-2 line-clamp-2">{{ product.name }}</h3>
      
      <div v-if="ratingSummary" class="flex items-center gap-1 mb-3">
        <div class="flex">
          <svg
            v-for="i in 5"
            :key="i"
            class="w-4 h-4"
            :class="i <= Math.floor(ratingSummary.averageRating) ? 'text-gold-500' : 'text-gray-200'"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        </div>
        <span class="text-sm text-gray-500">({{ ratingSummary.reviewCount }})</span>
      </div>
      
      <div class="flex items-center justify-between">
        <PriceDisplay v-if="!isPriceHidden" :price="product.price" :original-price="product.originalPrice" size="sm" />
        <p v-else class="text-sm font-semibold text-primary-700">Coming Soon</p>
        <BaseButton size="sm" :disabled="isOutOfStock || isUpcoming" @click="addToCart">
          {{ isUpcoming ? 'Soon' : isOutOfStock ? 'Sold Out' : 'Add' }}
        </BaseButton>
      </div>
    </div>
  </div>
</template>
