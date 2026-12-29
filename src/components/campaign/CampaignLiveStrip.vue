<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useCampaignsStore } from '@/stores/campaigns'
import CampaignLiveStripRow from './CampaignLiveStripRow.vue'

/**
 * The public live-campaigns strip on the footer (issue #188): the campaigns
 * running right now as shareable pills with a countdown each, reusing the
 * shared campaign countdown. Renders nothing while there are no live
 * campaigns or when the live list fails — the footer never breaks for it.
 */
const campaignsStore = useCampaignsStore()

const liveCampaigns = computed(() => campaignsStore.liveCampaigns)

onMounted(() => {
  void campaignsStore.fetchLiveCampaigns()
})
</script>

<template>
  <div v-if="liveCampaigns.length > 0" class="border-t border-primary-800 mt-8 pt-8">
    <div class="flex flex-wrap items-center gap-3">
      <h4 class="text-gold-400 font-semibold">Live campaigns</h4>
      <CampaignLiveStripRow
        v-for="campaign in liveCampaigns"
        :key="campaign.id"
        :campaign="campaign"
      />
    </div>
  </div>
</template>
