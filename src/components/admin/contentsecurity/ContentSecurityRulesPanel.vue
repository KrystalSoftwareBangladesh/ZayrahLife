<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { formatDate as formatDateValue } from '@/utils/format'
import { computed, onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import RuleFormModal from './RuleFormModal.vue'
import { CONTENT_SECURITY_PERMISSIONS } from './permissions'
import {
  HTML_ATTRIBUTE_PATTERN_TYPE_OPTIONS,
  OBFUSCATION_INDICATOR_OPTIONS,
  REDIRECT_MECHANISM_TYPE_OPTIONS,
  RULE_CATEGORY_OPTIONS,
  RULE_FAMILY_META,
  RULE_FAMILY_SUMMARY_KEY,
  RULE_SEVERITY_OPTIONS,
  formatCategory,
  formatMatchType,
  formatSeverity,
  optionLabel,
  severityClasses
} from './ruleConfig'
import {
  CONTENT_SECURITY_RULE_FAMILIES,
  useAdminContentSecurityRuleStore
} from '@/stores/admin/contentSecurityRuleStore'
import { useAdminPermissions } from '@/composables/useAdminPermissions'
import type {
  ContentSecurityRuleCategory,
  ContentSecurityRuleDetail,
  ContentSecurityRuleFamily,
  ContentSecurityRuleParamsMap,
  ContentSecurityRuleRow,
  ContentSecurityRuleSeverity,
  ContentSecurityRuleWrite
} from '@/api/types'

/**
 * Detection Rules tab: the seven rule families as sub-tabs, each with the
 * summary count badge, its own filters, table and create/edit/delete flow.
 */
const ruleStore = useAdminContentSecurityRuleStore()
const { can } = useAdminPermissions()

const activeFamily = ref<ContentSecurityRuleFamily>('keyword')
const meta = computed(() => RULE_FAMILY_META[activeFamily.value])

const searchQuery = ref('')
const categoryFilter = ref<'' | ContentSecurityRuleCategory>('')
const severityFilter = ref<'' | ContentSecurityRuleSeverity>('')
const enabledFilter = ref<'' | 'true' | 'false'>('')
const searchTimeout = ref<number | null>(null)

const showFormModal = ref(false)
const editingRule = ref<ContentSecurityRuleDetail | null>(null)
const submitError = ref<string | null>(null)

const confirmDelete = ref<ContentSecurityRuleRow | null>(null)
const actionError = ref('')

const columns = computed(() => [
  ...meta.value.columns,
  { key: 'category', label: 'Category', width: '130px' },
  { key: 'severity', label: 'Severity', width: '110px' },
  { key: 'is_enabled', label: 'Enabled', width: '100px' },
  { key: 'created_at', label: 'Created', width: '120px' },
  { key: 'actions', label: 'Actions', width: '190px' }
])

const familyBadge = (family: ContentSecurityRuleFamily): number | null => {
  const summary = ruleStore.summary
  return summary ? (summary[RULE_FAMILY_SUMMARY_KEY[family]] as number) : null
}

function permissionsFor(family: ContentSecurityRuleFamily) {
  return CONTENT_SECURITY_PERMISSIONS.rules[family]
}

onMounted(() => {
  void ruleStore.fetchSummary()
  void ruleStore.fetchRules(activeFamily.value)
})

const applyFilters = () => {
  const params = {
    search: searchQuery.value.trim() || undefined,
    category: categoryFilter.value || undefined,
    severity: severityFilter.value || undefined,
    is_enabled: enabledFilter.value === '' ? undefined : enabledFilter.value === 'true',
    page: 1
  } as ContentSecurityRuleParamsMap[ContentSecurityRuleFamily]
  void ruleStore.fetchRules(activeFamily.value, params)
}

const switchFamily = (family: ContentSecurityRuleFamily) => {
  activeFamily.value = family
  searchQuery.value = ''
  categoryFilter.value = ''
  severityFilter.value = ''
  enabledFilter.value = ''
  actionError.value = ''
  applyFilters()
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

const openCreateModal = () => {
  editingRule.value = null
  submitError.value = null
  ruleStore.clearCurrentRule()
  showFormModal.value = true
}

const openEditModal = async (row: ContentSecurityRuleRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  await ruleStore.loadRule(activeFamily.value, row.id)
  if (!ruleStore.currentRule) {
    actionError.value = ruleStore.detailError || 'Failed to load the rule'
    return
  }
  editingRule.value = ruleStore.currentRule
  submitError.value = null
  showFormModal.value = true
}

const submitRule = async (payload: ContentSecurityRuleWrite) => {
  const result = editingRule.value
    ? await ruleStore.updateRule(activeFamily.value, editingRule.value.id, payload)
    : await ruleStore.createRule(activeFamily.value, payload)

  if (result.success) {
    showFormModal.value = false
    editingRule.value = null
  } else {
    submitError.value = result.error || 'Failed to save the rule'
  }
}

const requestDelete = (row: ContentSecurityRuleRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmDelete.value = row
}

const runDelete = async () => {
  if (!confirmDelete.value) return
  const result = await ruleStore.deleteRule(activeFamily.value, confirmDelete.value.id)
  confirmDelete.value = null
  if (!result.success) {
    actionError.value = result.error || 'Failed to delete the rule'
  }
}

const formatDate = (value: string) => formatDateValue(value)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap gap-2">
      <button
        v-for="family in CONTENT_SECURITY_RULE_FAMILIES"
        :key="family"
        class="px-3 py-2 text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
        :class="activeFamily === family
          ? 'bg-primary-600 text-white'
          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'"
        @click="switchFamily(family)"
      >
        {{ RULE_FAMILY_META[family].label }}
        <span
          v-if="familyBadge(family) !== null"
          class="rounded-full px-2 py-0.5 text-xs font-semibold"
          :class="activeFamily === family ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'"
        >
          {{ familyBadge(family) }}
        </span>
      </button>
    </div>

    <ErrorState
      v-if="ruleStore.error[activeFamily]"
      :message="ruleStore.error[activeFamily] ?? ''"
      @retry="ruleStore.fetchRules(activeFamily)"
    />
    <ErrorState
      v-if="actionError"
      :message="actionError"
      :retryable="false"
    />

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            :placeholder="`Search ${meta.label.toLowerCase()}...`"
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            v-model="categoryFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in RULE_CATEGORY_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Severity</label>
          <select
            v-model="severityFilter"
            class="w-36 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in RULE_SEVERITY_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            v-model="enabledFilter"
            class="w-36 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </div>
        <div class="text-sm text-gray-500 ml-auto">
          {{ ruleStore.pagination[activeFamily].count }} rules
        </div>
        <button
          v-if="can(permissionsFor(activeFamily).add)"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
          @click="openCreateModal"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New {{ meta.label.replace(/s$/, '') }}
        </button>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="ruleStore.rules[activeFamily]"
      :loading="ruleStore.loading[activeFamily]"
      @row-click="can(permissionsFor(activeFamily).change) && openEditModal($event)"
    >
      <template #match_type="{ value }">
        <span class="text-sm">{{ formatMatchType(activeFamily, value) }}</span>
      </template>
      <template #pattern_type="{ value }">
        <span class="text-sm">{{ optionLabel(HTML_ATTRIBUTE_PATTERN_TYPE_OPTIONS, value) }}</span>
      </template>
      <template #mechanism_type="{ value }">
        <span class="text-sm">{{ optionLabel(REDIRECT_MECHANISM_TYPE_OPTIONS, value) }}</span>
      </template>
      <template #indicator="{ value }">
        <span class="text-sm">{{ optionLabel(OBFUSCATION_INDICATOR_OPTIONS, value) }}</span>
      </template>
      <template #category="{ value }">
        <span class="text-sm">{{ formatCategory(value) }}</span>
      </template>
      <template #severity="{ value }">
        <span class="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full" :class="severityClasses(value)">
          {{ formatSeverity(value) }}
        </span>
      </template>
      <template #is_enabled="{ value }">
        <StatusBadge :status="value ? 'ACTIVE' : 'INACTIVE'" size="sm" />
      </template>
      <template #created_at="{ value }">
        <span class="text-sm text-gray-500">{{ formatDate(value) }}</span>
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            v-if="can(permissionsFor(activeFamily).change)"
            class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEditModal(row)"
          >
            Edit
          </button>
          <button
            v-if="can(permissionsFor(activeFamily).remove)"
            class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestDelete(row)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="ruleStore.pagination[activeFamily].count > ruleStore.pagination[activeFamily].pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!ruleStore.pagination[activeFamily].hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="ruleStore.setPage(activeFamily, ruleStore.pagination[activeFamily].page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ ruleStore.pagination[activeFamily].page }}
        of {{ Math.ceil(ruleStore.pagination[activeFamily].count / ruleStore.pagination[activeFamily].pageSize) }}
      </span>
      <button
        :disabled="!ruleStore.pagination[activeFamily].hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="ruleStore.setPage(activeFamily, ruleStore.pagination[activeFamily].page + 1)"
      >
        Next
      </button>
    </div>

    <RuleFormModal
      :show="showFormModal"
      :family="activeFamily"
      :rule="editingRule"
      :error="submitError"
      @close="showFormModal = false"
      @submit="submitRule"
    />

    <ConfirmModal
      :show="!!confirmDelete"
      title="Delete Rule"
      :message="`Delete this ${meta.singular}? Findings it already produced keep their recorded values.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDelete"
      @cancel="confirmDelete = null"
    />
  </div>
</template>
