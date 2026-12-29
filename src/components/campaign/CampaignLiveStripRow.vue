<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useCampaignCountdown } from '@/composables/useCampaignCountdown'
import type { CampaignPublicSummary } from '@/api/types'

/**
 * One live-campaign pill for the footer strip (issue #188). The countdown
 * is the shared campaign countdown; the public live list carries no server
 * clock (only the landing detail does), so the pill's countdown is
 * estimated from the local clock while the phase itself still comes from
 * the backend.
 */
const props = defineProps<{ campaign: CampaignPublicSummary }>()

const { countdownText } = useCampaignCountdown(
  computed(() => ({ endsAt: props.campaign.ends_at, serverTime: null }))
)
</script>

<template>
  <RouterLink
    :to="`/campaign/${campaign.slug}`"
    class="inline-flex items-center gap-2 rounded-full bg-primary-800 px-4 py-1.5 text-sm text-primary-100 hover:bg-primary-700 hover:text-white transition-colors"
  >
    <span class="w-2 h-2 rounded-full bg-gold-500"></span>
    <span class="font-medium">{{ campaign.name }}</span>
    <span v-if="countdownText" class="text-xs text-primary-300 tabular-nums">
      Ends in {{ countdownText }}
    </span>
    <span v-else-if="campaign.ends_at" class="text-xs text-primary-300">On now</span>
    <span v-else class="text-xs text-primary-300">Runs until further notice</span>
  </RouterLink>
</template>
