<script setup lang="ts">
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import {
  detectorLabel,
  formatDateTime,
  formatCategory,
  formatSeverity,
  humanizeFieldName,
  scanStatusClasses,
  severityClasses
} from './ruleConfig'
import { CONTENT_SECURITY_PERMISSIONS } from './permissions'
import { useAdminPermissions } from '@/composables/useAdminPermissions'
import type { ContentScanDetail } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'

/**
 * One scan result: the scanned target, its risk summary and the findings
 * the run produced, with a rescan action (useful right after rule changes).
 */
defineProps<{
  show: boolean
  scan: ContentScanDetail | null
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  rescan: []
}>()

const { can } = useAdminPermissions()

const findingColumns = [
  { key: 'detector', label: 'Detector', width: '150px' },
  { key: 'severity', label: 'Severity', width: '100px' },
  { key: 'category', label: 'Category', width: '120px' },
  { key: 'rule_value', label: 'Rule' },
  { key: 'matched_value', label: 'Matched' },
  { key: 'message', label: 'Message' },
  { key: 'review_status', label: 'Review', width: '120px' }
]
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="show" class="z-50 fixed inset-0 flex items-center justify-center p-4 overflow-y-auto">
        <div class="fixed inset-0 bg-black/50" @click="emit('close')"></div>
        <div class="relative bg-white rounded-lg shadow-xl max-w-4xl w-full my-8">
          <div class="flex items-center justify-between p-4 border-b border-gray-200">
            <h3 class="text-lg font-semibold text-gray-900">Scan Result</h3>
            <button
              class="p-1 text-gray-400 hover:text-gray-600 rounded transition-colors"
              @click="emit('close')"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div class="p-4 max-h-[70vh] overflow-y-auto space-y-4">
            <div v-if="loading" class="py-8 text-center text-gray-500">Loading...</div>
            <ErrorState
              v-else-if="error"
              :message="error"
              :retryable="false"
            />

            <template v-else-if="scan">
              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p class="text-xs text-gray-500">Target</p>
                  <p class="text-sm font-medium text-gray-900">
                    {{ scan.object_label || `${scan.content_type} #${scan.object_id}` }}
                  </p>
                  <p class="text-xs text-gray-500">{{ scan.content_type }} #{{ scan.object_id }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Field</p>
                  <p class="text-sm font-medium text-gray-900">{{ humanizeFieldName(scan.field_name) }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Status</p>
                  <span class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full" :class="scanStatusClasses(scan.status)">
                    {{ scan.status.replace(/_/g, ' ') }}
                  </span>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Risk Score</p>
                  <p class="text-sm font-medium text-gray-900">{{ scan.risk_score }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Scanned At</p>
                  <p class="text-sm text-gray-900">{{ formatDateTime(scan.scanned_at) }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Scanner Version</p>
                  <p class="text-sm text-gray-900">{{ scan.scanner_version }}</p>
                </div>
                <div class="col-span-2">
                  <p class="text-xs text-gray-500">Content Hash</p>
                  <p class="text-xs text-gray-900 font-mono truncate">{{ scan.content_hash || '-' }}</p>
                </div>
              </div>

              <div>
                <h4 class="text-sm font-semibold text-gray-900 mb-2">
                  Findings ({{ scan.findings.length }})
                </h4>
                <DataTable :columns="findingColumns" :data="scan.findings">
                  <template #detector="{ value }">
                    <span class="text-sm">{{ detectorLabel(value) }}</span>
                  </template>
                  <template #severity="{ value }">
                    <span class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full" :class="severityClasses(value)">
                      {{ formatSeverity(value) }}
                    </span>
                  </template>
                  <template #category="{ value }">
                    <span class="text-sm">{{ formatCategory(value) }}</span>
                  </template>
                  <template #rule_value="{ value }">
                    <span class="text-xs font-mono text-gray-600">{{ value || '-' }}</span>
                  </template>
                  <template #matched_value="{ value }">
                    <span class="text-xs font-mono text-gray-600">{{ value || '-' }}</span>
                  </template>
                  <template #message="{ value }">
                    <span class="text-sm text-gray-700">{{ value }}</span>
                  </template>
                  <template #review_status="{ value }">
                    <StatusBadge :status="value" size="sm" />
                  </template>
                </DataTable>
              </div>
            </template>
          </div>

          <div class="flex justify-end gap-3 p-4 border-t border-gray-200 bg-gray-50 rounded-b-lg">
            <button
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              @click="emit('close')"
            >
              Close
            </button>
            <button
              v-if="scan && can(CONTENT_SECURITY_PERMISSIONS.runContentScan)"
              class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
              @click="emit('rescan')"
            >
              Rescan
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
