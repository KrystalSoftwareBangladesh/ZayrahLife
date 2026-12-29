<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

/**
 * Cart persistence messaging (issue #185): spells out the sync state of the
 * cart so guests know it lives only in this browsing session and signed-in
 * shoppers know the backend keeps it. The cart store behaviour is unchanged.
 */
const authStore = useAuthStore()

const isGuest = computed(() => !authStore.isAuthenticated)
</script>

<template>
  <p class="text-sm text-gray-500">
    <template v-if="isGuest">
      You're shopping as a guest — this cart is kept for this visit only.
      <RouterLink to="/login" class="font-medium text-primary-700 hover:text-primary-800">
        Sign in
      </RouterLink>
      to save it to your account.
    </template>
    <template v-else>
      Your cart is synced to your account and follows you across devices.
    </template>
  </p>
</template>
