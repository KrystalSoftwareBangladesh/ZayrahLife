<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useProductStore } from '@/stores/products'
import { useCartStore } from '@/stores/cart'
import { useAuthStore } from '@/stores/auth'
import { useWishlistStore } from '@/stores/wishlist'
import { useProductVariants } from '@/composables/useProductVariants'
import BaseButton from '@/components/common/BaseButton.vue'
import PriceDisplay from '@/components/common/PriceDisplay.vue'
import ProductGallery from '@/components/product/ProductGallery.vue'
import ProductQuestions from '@/components/product/ProductQuestions.vue'
import ProductReviews from '@/components/product/ProductReviews.vue'
import QuantitySelector from '@/components/common/QuantitySelector.vue'

const route = useRoute()
const router = useRouter()
const productStore = useProductStore()
const cartStore = useCartStore()

const product = ref<ReturnType<typeof productStore.getProductById> | null>(null)
const addedToCart = ref(false)

const {
  selectedVariantId,
  selectedColor,
  selectedSize,
  availableColors,
  availableSizes,
  quantity,
  currentPrice,
  originalPrice,
  isInStock,
  isLowStock,
  stockLabel,
  canAddToCart,
  maxQuantity,
  getVariantStock
} = useProductVariants(product as any)

const loadProduct = async (rawId: unknown) => {
  const id = Array.isArray(rawId) ? rawId[0] : rawId
  if (!id) {
    product.value = null
    return
  }

  await productStore.fetchProducts()
  const existing = productStore.getProductById(id)
  if (existing) {
    product.value = existing
    return
  }

  product.value = await productStore.fetchProductById(id)
}

onMounted(() => {
  void loadProduct(route.params.id)
})

watch(() => route.params.id, (newId) => {
  void loadProduct(newId)
})

watch(productStore.products, () => {
  const id = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id
  if (id) {
    const latest = productStore.getProductById(id)
    if (latest) {
      product.value = latest
    }
  }
})

const productId = computed(() => product.value?.id ?? (Array.isArray(route.params.id) ? route.params.id[0] : route.params.id))

// issue #173: the rendition sets of the images, in backend order (the
// default image first) — produced by the issue #169 mapping, not re-derived.
const gallerySources = computed(() => product.value?.imageSources ?? [])

// ── Wishlist toggle (issue #107) ────────────────────────────────
const authStore = useAuthStore()
const wishlistStore = useWishlistStore()
void wishlistStore.ensureLoaded()

const isWishlisted = computed(() => wishlistStore.isWishlisted(Number(productId.value)))
const isWishlistToggling = computed(() => wishlistStore.toggling === Number(productId.value))

const toggleWishlist = () => {
  if (!authStore.isAuthenticated) {
    router.push({ name: 'login', query: { redirect: route.fullPath } })
    return
  }
  void wishlistStore.toggle({ id: Number(productId.value) })
}
// ── End wishlist toggle ─────────────────────────────────────────

const navigateToCategory = () => {
  if (product.value?.category) {
    router.push({ name: 'products', query: { category: product.value.category } })
  }
}

const addToCart = () => {
  if (product.value && canAddToCart.value) {
    cartStore.addItem(
      product.value, 
      quantity.value, 
      selectedColor.value, 
      selectedSize.value,
      currentPrice.value,
      selectedVariantId.value ?? undefined
    )
    addedToCart.value = true
    setTimeout(() => {
      addedToCart.value = false
    }, 2000)
  }
}

const buyNow = () => {
  if (canAddToCart.value) {
    addToCart()
    router.push({ name: 'cart' })
  }
}

const isSizeAvailable = (size: string) => {
  return getVariantStock(selectedColor.value || '', size) > 0
}

// issue #175: real per-colour variant stock — a colour whose variants are
// all sold out cannot be picked.
const colorStock = (color: string): number => {
  const variants = product.value?.variants ?? []
  return variants
    .filter(variant => variant.color === color)
    .reduce((sum, variant) => sum + Math.max(0, variant.stock), 0)
}

// issue #175: the purchase buttons speak the same state vocabulary as the
// product cards (Coming Soon / Sold Out).
const purchaseStateLabel = computed(() => (product.value?.upcoming ? 'Coming Soon' : 'Sold Out'))
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 lg:pb-8">
    <template v-if="product">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div>
          <!-- issue #173: rendition-based gallery with zoom/lightbox. -->
          <ProductGallery :sources="gallerySources" :product-name="product.name" />
        </div>

        <div>
          <button 
            @click="navigateToCategory"
            class="text-primary-600 font-medium mb-2 hover:text-primary-700 hover:underline cursor-pointer"
          >
            {{ product.categoryName }}
          </button>
          <h1 class="text-3xl font-bold text-gray-900 mb-4">{{ product.name }}</h1>

          <!-- issue #175: upcoming products never expose a price. -->
          <PriceDisplay v-if="!product.priceHidden" :price="currentPrice" :original-price="originalPrice" size="xl" class="mb-6" />
          <p v-else class="text-lg font-semibold text-primary-700 mb-6">Coming Soon</p>

          <p v-if="product.brand" class="text-sm text-gray-500 mb-2">
            Brand: <span class="font-medium text-gray-700">{{ product.brand }}</span>
          </p>

          <p v-if="product.description" class="text-gray-600 mb-8">{{ product.description }}</p>

          <div v-if="product.warranty" class="mb-8 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-primary-50 text-primary-800">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span class="text-sm font-medium">Warranty: {{ product.warranty }}</span>
          </div>

          <div v-if="availableColors.length > 0" class="mb-6">
            <h3 class="text-sm font-medium text-gray-900 mb-3">Color</h3>
            <div class="flex gap-2">
              <button
                v-for="color in availableColors"
                :key="color"
                :disabled="colorStock(color) <= 0"
                :class="[
                  'px-4 py-2 rounded-lg border-2 text-sm font-medium transition-colors',
                  selectedColor === color
                    ? 'border-primary-600 bg-primary-50 text-primary-700'
                    : colorStock(color) <= 0
                      ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed line-through'
                      : 'border-gray-200 hover:border-gray-300'
                ]"
                @click="colorStock(color) > 0 && (selectedColor = color)"
              >
                {{ color }}
              </button>
            </div>
          </div>

          <div v-if="availableSizes.length > 0" class="mb-6">
            <h3 class="text-sm font-medium text-gray-900 mb-3">Size</h3>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="size in availableSizes"
                :key="size || 'default'"
                :disabled="!size || !isSizeAvailable(size)"
                :class="[
                  'w-12 h-12 rounded-lg border-2 text-sm font-medium transition-colors',
                  selectedSize === size
                    ? 'border-primary-600 bg-primary-50 text-primary-700'
                    : !size || !isSizeAvailable(size)
                      ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed line-through'
                      : 'border-gray-200 hover:border-gray-300'
                ]"
                @click="size && isSizeAvailable(size) && (selectedSize = size)"
              >
                {{ size }}
              </button>
            </div>
          </div>

          <div class="mb-8">
            <h3 class="text-sm font-medium text-gray-900 mb-3">Quantity</h3>
            <QuantitySelector v-model="quantity" :max="maxQuantity" :disabled="!isInStock" />
          </div>

          <div class="mb-6">
            <p 
              :class="[
                'font-medium',
                !isInStock ? 'text-red-600' : isLowStock ? 'text-orange-600' : 'text-green-600'
              ]"
            >
              {{ stockLabel }}
            </p>
          </div>

          <div class="flex gap-4">
            <BaseButton
              size="lg"
              :disabled="!canAddToCart"
              class="flex-1"
              @click="addToCart"
            >
              {{ addedToCart ? 'Added to Cart!' : canAddToCart ? 'Add to Cart' : purchaseStateLabel }}
            </BaseButton>
            <BaseButton
              size="lg"
              variant="outline"
              :disabled="!canAddToCart"
              class="flex-1"
              @click="buyNow"
            >
              {{ canAddToCart ? 'Buy Now' : purchaseStateLabel }}
            </BaseButton>
            <!-- Wishlist toggle (issue #107). -->
            <button
              type="button"
              class="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 text-lg font-medium rounded-lg border-2 transition-colors disabled:opacity-60"
              :class="isWishlisted
                ? 'border-red-500 text-red-500 bg-red-50'
                : 'border-gray-300 text-gray-700 hover:border-red-500 hover:text-red-500'"
              :disabled="isWishlistToggling"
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
              {{ isWishlisted ? 'Saved' : 'Wishlist' }}
            </button>
          </div>
        </div>
      </div>

      <div class="mt-12 space-y-12">
        <section class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-2xl font-bold text-gray-900 mb-6">Customer Reviews</h2>
          <ProductReviews :product-id="productId" />
        </section>

        <section class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-2xl font-bold text-gray-900 mb-6">Questions & Answers</h2>
          <ProductQuestions :product-id="productId" />
        </section>
      </div>

      <!-- issue #173: sticky add-to-cart bar (mobile only). Fixed-positioned
           so it never shifts the layout; the page reserves its height via
           pb-28 on small screens. -->
      <div class="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div class="flex items-center gap-3">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium text-gray-900">{{ product.name }}</p>
            <PriceDisplay v-if="!product.priceHidden" :price="currentPrice" :original-price="originalPrice" size="sm" />
            <p v-else class="text-sm font-semibold text-primary-700">Coming Soon</p>
          </div>
          <BaseButton
            :disabled="!canAddToCart"
            class="flex-shrink-0"
            @click="addToCart"
          >
            {{ addedToCart ? 'Added!' : 'Add to Cart' }}
          </BaseButton>
        </div>
      </div>
    </template>

    <div v-else class="text-center py-16">
      <p class="text-gray-500">Product not found.</p>
      <RouterLink to="/products" class="text-primary-600 hover:text-primary-700 mt-4 inline-block">
        Back to Products
      </RouterLink>
    </div>
  </div>
</template>
