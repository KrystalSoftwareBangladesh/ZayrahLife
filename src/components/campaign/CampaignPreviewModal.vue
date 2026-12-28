<script setup lang="ts">
import FormModal from '@/components/admin/FormModal.vue'
import type { CampaignResultSummary } from '@/stores/admin/campaignStore'
import type { CampaignSkippedProduct, CampaignSkipReason } from '@/api/types'

withDefaults(defineProps<{
  show: boolean
  title?: string
  summary?: CampaignResultSummary | null
}>(), {
  title: 'Campaign Preview',
  summary: null
})

const emit = defineEmits<{
  close: []
}>()

const REASON_LABELS: Record<CampaignSkipReason, string> = {
  UPCOMING: 'Upcoming product',
  OUT_OF_STOCK: 'Out of stock',
  AMOUNT_NOT_BELOW_PRICE: 'Rule does not lower the price',
  IN_OTHER_CAMPAIGN: 'In another campaign'
}

function reasonLabel(skipped: CampaignSkippedProduct): string {
  return REASON_LABELS[skipped.reason] || skipped.reason
}
</script>

<template>
  <FormModal
    :show="show"
    :title="title"
    size="lg"
    @close="emit('close')"
  >
    <div v-if="summary" class="space-y-4">
      <div class="grid grid-cols-2 gap-4">
        <div v-if="summary.matched !== null" class="p-4 bg-gray-50 rounded-lg">
          <p class="text-sm text-gray-500">Matched products</p>
          <p class="text-2xl font-semibold text-gray-900">{{ summary.matched }}</p>
        </div>
        <div class="p-4 bg-green-50 rounded-lg">
          <p class="text-sm text-gray-600">Discounted products</p>
          <p class="text-2xl font-semibold text-green-700">{{ summary.discounted }}</p>
        </div>
      </div>

      <div
        v-if="summary.datesChecked === false"
        class="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800"
      >
        This campaign has no dates yet, so overlaps with other campaigns could
        not be checked.
      </div>

      <div v-if="summary.skipped.length > 0">
        <h4 class="text-sm font-medium text-gray-700 mb-2">
          Kept out ({{ summary.skipped.length }})
        </h4>
        <div class="border border-gray-200 rounded-lg overflow-hidden">
          <table class="min-w-full divide-y divide-gray-200 text-sm">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-for="skipped in summary.skipped" :key="skipped.product_id">
                <td class="px-4 py-2 text-gray-900">{{ skipped.product_name }}</td>
                <td class="px-4 py-2 text-gray-600">
                  {{ reasonLabel(skipped) }}
                  <span v-if="skipped.reason === 'IN_OTHER_CAMPAIGN' && skipped.campaign_name">
                    — "{{ skipped.campaign_name }}"
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p v-else class="text-sm text-gray-500">
        Every matched product can be discounted by this campaign.
      </p>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
        @click="emit('close')"
      >
        Close
      </button>
    </template>
  </FormModal>
</template>
