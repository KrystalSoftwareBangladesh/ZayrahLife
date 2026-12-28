<script setup lang="ts">
import { computed } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import { countedEntries, skipReasonLabel, type MessageChannel } from './marketingLabels'
import type { EmailCampaignPreview, SmsCampaignPreview } from '@/api/types'

/**
 * Shared preview-before-send modal for email and SMS campaigns: how many
 * recipients, who is left out and why, the backend warnings, and rendered
 * samples. Displays nothing the backend did not report.
 */
const props = withDefaults(defineProps<{
  show: boolean
  title?: string
  channel: MessageChannel
  preview?: EmailCampaignPreview | SmsCampaignPreview | null
}>(), {
  title: 'Campaign Preview',
  preview: null
})

const emit = defineEmits<{
  close: []
}>()

const skippedRows = computed(() => countedEntries(props.preview?.skipped))

const warnings = computed(() => props.preview?.warnings ?? [])

const isSms = computed(() => props.channel === 'sms')

const totalParts = computed(() =>
  props.channel === 'sms' ? (props.preview as SmsCampaignPreview | null)?.total_parts ?? null : null
)
</script>

<template>
  <FormModal
    :show="show"
    :title="title"
    size="lg"
    @close="emit('close')"
  >
    <div v-if="preview" class="space-y-4">
      <div class="grid grid-cols-2 gap-4">
        <div class="p-4 bg-primary-50 rounded-lg">
          <p class="text-sm text-gray-500">Recipients</p>
          <p class="text-2xl font-semibold text-gray-900">{{ preview.recipients }}</p>
          <p class="text-xs text-gray-500 mt-1">
            {{ preview.from_customers }} from customers · {{ preview.from_lists }} from imported lists
          </p>
        </div>
        <div class="p-4 bg-gray-50 rounded-lg">
          <p class="text-sm text-gray-500">Skipped</p>
          <p class="text-2xl font-semibold text-gray-900">{{ preview.skipped_total }}</p>
          <p v-if="totalParts !== null" class="text-xs text-gray-500 mt-1">
            {{ totalParts }} SMS parts in total
          </p>
        </div>
      </div>

      <div v-if="skippedRows.length > 0">
        <h4 class="text-sm font-medium text-gray-700 mb-2">Kept out ({{ preview.skipped_total }})</h4>
        <div class="border border-gray-200 rounded-lg overflow-hidden">
          <table class="min-w-full divide-y divide-gray-200 text-sm">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
                <th class="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Count</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-for="row in skippedRows" :key="row.key">
                <td class="px-4 py-2 text-gray-900">{{ skipReasonLabel(channel, row.key) }}</td>
                <td class="px-4 py-2 text-gray-600">{{ row.count }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-else class="text-sm text-gray-500">
        Nobody is kept out of this audience.
      </p>

      <div v-if="warnings.length > 0" class="p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <p class="text-sm font-medium text-amber-800 mb-1">Warnings</p>
        <ul class="text-sm text-amber-800 list-disc list-inside space-y-0.5">
          <li v-for="warning in warnings" :key="warning">{{ warning }}</li>
        </ul>
      </div>

      <div v-if="preview.samples.length > 0">
        <h4 class="text-sm font-medium text-gray-700 mb-2">Samples ({{ preview.samples.length }})</h4>
        <div class="space-y-2">
          <div
            v-for="(sample, index) in preview.samples"
            :key="index"
            class="p-3 border border-gray-200 rounded-lg text-sm"
          >
            <template v-if="!isSms">
              <p class="text-xs text-gray-500">{{ (sample as EmailCampaignPreview['samples'][number]).email }}</p>
              <p class="font-medium text-gray-900">
                {{ (sample as EmailCampaignPreview['samples'][number]).subject }}
              </p>
              <p class="text-gray-700 whitespace-pre-line mt-1">
                {{ (sample as EmailCampaignPreview['samples'][number]).body }}
              </p>
            </template>
            <template v-else>
              <p class="text-xs text-gray-500">
                {{ (sample as SmsCampaignPreview['samples'][number]).phone }}
                <span class="ml-2">
                  {{ (sample as SmsCampaignPreview['samples'][number]).characters }} characters ·
                  {{ (sample as SmsCampaignPreview['samples'][number]).encoding }} ·
                  {{ (sample as SmsCampaignPreview['samples'][number]).parts }} part(s)
                </span>
              </p>
              <p class="text-gray-700 whitespace-pre-line mt-1">
                {{ (sample as SmsCampaignPreview['samples'][number]).message }}
              </p>
            </template>
          </div>
        </div>
      </div>
    </div>

    <template #actions>
      <slot name="actions">
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
          @click="emit('close')"
        >
          Close
        </button>
      </slot>
    </template>
  </FormModal>
</template>
