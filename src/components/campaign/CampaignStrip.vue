<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useCampaignsStore } from '@/stores/campaigns'

const campaignsStore = useCampaignsStore()

const campaigns = computed(() => campaignsStore.liveCampaigns)

function formatEndsAt(value: string | null): string {
  return value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

onMounted(() => {
  void campaignsStore.fetchLiveCampaigns()
})
</script>

<template>
  <section v-if="campaigns.length > 0" class="bg-white py-12">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl md:text-3xl font-bold text-gray-900">
          Live Campaigns
        </h2>
        <span class="text-sm text-gray-500">Limited-time offers</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        <RouterLink
          v-for="campaign in campaigns"
          :key="campaign.id"
          :to="{ name: 'campaign', params: { slug: campaign.slug } }"
          class="group relative overflow-hidden rounded-xl bg-gradient-to-br from-primary-800 to-primary-900 p-6 text-white hover:from-primary-700 hover:to-primary-800 transition-colors"
        >
          <p class="text-xs font-semibold uppercase tracking-wider text-gold-400">
            On now
          </p>
          <h3 class="mt-2 text-lg font-semibold group-hover:text-gold-400 transition-colors">
            {{ campaign.name }}
          </h3>
          <p v-if="campaign.ends_at" class="mt-1 text-sm text-primary-200">
            Ends {{ formatEndsAt(campaign.ends_at) }}
          </p>
          <span class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gold-400">
            Shop the campaign
            <svg class="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </RouterLink>
      </div>
    </div>
  </section>
</template>
