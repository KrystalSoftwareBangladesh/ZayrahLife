<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useWishlistStore } from '@/stores/wishlist'
import BaseButton from '@/components/common/BaseButton.vue'
import WishlistItemCard from '@/components/wishlist/WishlistItemCard.vue'

const wishlistStore = useWishlistStore()

const hasItems = computed(() => wishlistStore.cards.length > 0)

onMounted(() => {
  void wishlistStore.load()
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-gray-900 mb-2">My Wishlist</h1>
      <p class="text-gray-500">Products you saved for later</p>
    </div>

    <div v-if="wishlistStore.error" class="mb-6 flex items-center gap-4 p-4 bg-red-50 border border-red-200 rounded-lg">
      <p class="text-red-600">{{ wishlistStore.error }}</p>
      <BaseButton size="sm" variant="outline" @click="wishlistStore.load()">Try Again</BaseButton>
    </div>

    <div v-if="wishlistStore.loading && !hasItems" class="text-center py-16">
      <p class="text-gray-500">Loading your wishlist…</p>
    </div>

    <div
      v-else-if="hasItems"
      class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 transition-opacity"
      :class="{ 'opacity-60': wishlistStore.loading }"
    >
      <WishlistItemCard
        v-for="entry in wishlistStore.cards"
        :key="entry.item.id"
        :item="entry.item"
        :product="entry.product"
      />
    </div>

    <div v-else class="text-center py-16">
      <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-gray-100 mb-4">
        <svg class="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>
      </div>
      <p class="text-gray-500 mb-4">Your wishlist is empty.</p>
      <p class="text-sm text-gray-500 mb-6">
        Tap the heart on any product to save it here.
      </p>
      <RouterLink :to="{ name: 'products' }">
        <BaseButton variant="outline">Browse Products</BaseButton>
      </RouterLink>
    </div>
  </div>
</template>
