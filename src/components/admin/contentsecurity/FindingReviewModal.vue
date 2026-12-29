<script setup lang="ts">
import { ref, watch } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import {
  detectorLabel,
  formatCategory,
  formatDateTime,
  formatSeverity,
  humanizeFieldName,
  severityClasses
} from './ruleConfig'
import { CONTENT_SECURITY_PERMISSIONS } from './permissions'
import { findingTransitionAllowed } from '@/stores/admin/contentSecurityFindingStore'
import { useAdminPermissions } from '@/composables/useAdminPermissions'
import type { ContentScanFindingDetail } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'

/**
 * One finding's detail plus its review actions. The buttons follow the
 * review workflow (PENDING -> FALSE_POSITIVE | CONFIRMED -> RESOLVED), so a
 * terminal finding shows no actions at all. The optional note travels with
 * the decision, after a confirmation step.
 */
type ReviewAction = 'FALSE_POSITIVE' | 'CONFIRMED' | 'RESOLVED'

const props = defineProps<{
  show: boolean
  finding: ContentScanFindingDetail | null
  loading: boolean
  error: string | null
  actionError: string | null
  busy: boolean
}>()

const emit = defineEmits<{
  close: []
  decide: [action: ReviewAction, note: string]
}>()

const { can } = useAdminPermissions()

const note = ref('')
const pendingAction = ref<ReviewAction | null>(null)

watch(
  () => props.show,
  shown => {
    if (shown) {
      note.value = ''
      pendingAction.value = null
    }
  }
)

const allowed = (action: ReviewAction): boolean =>
  !!props.finding && findingTransitionAllowed(props.finding.review_status, action)

const showReviewActions = () =>
  (allowed('FALSE_POSITIVE') || allowed('CONFIRMED')) &&
  can(CONTENT_SECURITY_PERMISSIONS.reviewContentScanFinding)

const showResolveAction = () =>
  allowed('RESOLVED') && can(CONTENT_SECURITY_PERMISSIONS.resolveContentScanFinding)

const actionCopy: Record<ReviewAction, { title: string; message: string; confirm: string }> = {
  FALSE_POSITIVE: {
    title: 'Mark As False Positive',
    message: 'Record this detection as harmless? It stays on the scan record.',
    confirm: 'Mark False Positive'
  },
  CONFIRMED: {
    title: 'Confirm Finding',
    message: 'Record this detection as genuinely suspicious?',
    confirm: 'Confirm'
  },
  RESOLVED: {
    title: 'Resolve Finding',
    message: 'Mark this confirmed finding as resolved once the content has been dealt with?',
    confirm: 'Resolve'
  }
}

const runDecision = () => {
  if (!pendingAction.value) return
  const action = pendingAction.value
  pendingAction.value = null
  emit('decide', action, note.value.trim())
}

const metadataColumns = [
  { key: 'key', label: 'Metadata', width: '220px' },
  { key: 'value', label: 'Value' }
]
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="show" class="z-50 fixed inset-0 flex items-center justify-center p-4 overflow-y-auto">
        <div class="fixed inset-0 bg-black/50" @click="emit('close')"></div>
        <div class="relative bg-white rounded-lg shadow-xl max-w-3xl w-full my-8">
          <div class="flex items-center justify-between p-4 border-b border-gray-200">
            <h3 class="text-lg font-semibold text-gray-900">Finding #{{ finding?.id ?? '' }}</h3>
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

            <template v-else-if="finding">
              <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p class="text-xs text-gray-500">Target</p>
                  <p class="text-sm font-medium text-gray-900">
                    {{ finding.content_type }} #{{ finding.object_id }}
                  </p>
                  <p class="text-xs text-gray-500">{{ humanizeFieldName(finding.field_name) }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Detector</p>
                  <p class="text-sm font-medium text-gray-900">{{ detectorLabel(finding.detector) }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Scan</p>
                  <p class="text-sm text-gray-900">#{{ finding.scan }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Category</p>
                  <p class="text-sm text-gray-900">{{ formatCategory(finding.category) }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Severity</p>
                  <span class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full" :class="severityClasses(finding.severity)">
                    {{ formatSeverity(finding.severity) }}
                  </span>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Review Status</p>
                  <StatusBadge :status="finding.review_status" size="sm" />
                </div>
                <div>
                  <p class="text-xs text-gray-500">Rule</p>
                  <p class="text-xs font-mono text-gray-700">{{ finding.rule_value || '-' }}</p>
                  <p v-if="finding.rule_id_value" class="text-xs text-gray-500">Rule #{{ finding.rule_id_value }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Matched Value</p>
                  <p class="text-xs font-mono text-gray-700 break-all">{{ finding.matched_value || '-' }}</p>
                </div>
                <div>
                  <p class="text-xs text-gray-500">Created</p>
                  <p class="text-sm text-gray-900">{{ formatDateTime(finding.created_at) }}</p>
                </div>
              </div>

              <div>
                <p class="text-xs text-gray-500">Message</p>
                <p class="text-sm text-gray-900">{{ finding.message }}</p>
              </div>

              <div v-if="Object.keys(finding.metadata || {}).length > 0">
                <DataTable :columns="metadataColumns" :data="Object.entries(finding.metadata).map(([key, value]) => ({ id: key, key, value: String(value) }))" />
              </div>

              <div v-if="finding.reviewed_at" class="p-4 bg-gray-50 rounded-lg">
                <p class="text-xs text-gray-500">
                  Reviewed by {{ finding.reviewed_by || 'unknown' }} · {{ formatDateTime(finding.reviewed_at) }}
                </p>
                <p v-if="finding.review_note" class="text-sm text-gray-700 mt-1">{{ finding.review_note }}</p>
              </div>

              <div v-if="showReviewActions() || showResolveAction()">
                <label class="block text-sm font-medium text-gray-700 mb-1">Review Note (optional)</label>
                <textarea
                  v-model="note"
                  rows="3"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <p v-if="actionError" class="text-sm text-red-600">{{ actionError }}</p>
            </template>
          </div>

          <div class="flex justify-between gap-3 p-4 border-t border-gray-200 bg-gray-50 rounded-b-lg">
            <button
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              @click="emit('close')"
            >
              Close
            </button>
            <div class="flex gap-3">
              <button
                v-if="allowed('FALSE_POSITIVE') && can(CONTENT_SECURITY_PERMISSIONS.reviewContentScanFinding)"
                :disabled="busy"
                class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-60"
                @click="pendingAction = 'FALSE_POSITIVE'"
              >
                Mark False Positive
              </button>
              <button
                v-if="allowed('CONFIRMED') && can(CONTENT_SECURITY_PERMISSIONS.reviewContentScanFinding)"
                :disabled="busy"
                class="px-4 py-2 text-sm font-medium text-white bg-orange-600 rounded-lg hover:bg-orange-700 disabled:opacity-60"
                @click="pendingAction = 'CONFIRMED'"
              >
                Confirm
              </button>
              <button
                v-if="allowed('RESOLVED') && can(CONTENT_SECURITY_PERMISSIONS.resolveContentScanFinding)"
                :disabled="busy"
                class="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-60"
                @click="pendingAction = 'RESOLVED'"
              >
                Resolve
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <ConfirmModal
      :show="!!pendingAction"
      :title="pendingAction ? actionCopy[pendingAction].title : ''"
      :message="pendingAction ? actionCopy[pendingAction].message : ''"
      :confirm-text="pendingAction ? actionCopy[pendingAction].confirm : 'Confirm'"
      :variant="pendingAction === 'FALSE_POSITIVE' ? 'warning' : 'primary'"
      @confirm="runDecision"
      @cancel="pendingAction = null"
    />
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
