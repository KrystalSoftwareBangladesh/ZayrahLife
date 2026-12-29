<script setup lang="ts">
import { computed } from 'vue'
import ProductCard from '@/components/product/ProductCard.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import { useWishlistStore, type WishlistCardProduct } from '@/stores/wishlist'
import type { WishlistItem } from '@/api/types'

/**
 * One `/wishlist` grid entry (issue #134): the shared product card plus the
 * move-to-cart action, which adds the product to the cart and drops the
 * wishlist row in one step.
 */
const props = defineProps<{ item: WishlistItem; product: WishlistCardProduct }>()

const wishlistStore = useWishlistStore()

const canMove = computed(() => !props.product.outOfStock && !props.product.upcoming)
const isMoving = computed(() => wishlistStore.moving === props.item.id)

const moveToCart = () => {
  if (!canMove.value || isMoving.value) return
  void wishlistStore.moveToCart(props.item.id)
}
</script>

<template>
  <div>
    <ProductCard :product="product" />
    <div class="mt-2">
      <BaseButton
        size="sm"
        variant="outline"
        full-width
        :disabled="!canMove"
        :loading="isMoving"
        @click="moveToCart"
      >
        {{ product.outOfStock ? 'Out of Stock' : product.upcoming ? 'Coming Soon' : 'Move to Cart' }}
      </BaseButton>
    </div>
  </div>
</template>
