<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import FormInput from '@/components/admin/FormInput.vue'
import {
  DOMAIN_MATCH_TYPE_OPTIONS,
  HTML_ATTRIBUTE_PATTERN_TYPE_OPTIONS,
  KEYWORD_MATCH_TYPE_OPTIONS,
  OBFUSCATION_INDICATOR_OPTIONS,
  REDIRECT_MECHANISM_TYPE_OPTIONS,
  RULE_CATEGORY_OPTIONS,
  RULE_FAMILY_META,
  RULE_SEVERITY_OPTIONS
} from './ruleConfig'
import type {
  ContentSecurityRuleCategory,
  ContentSecurityRuleDetail,
  ContentSecurityRuleFamily,
  ContentSecurityRuleSeverity,
  ContentSecurityRuleWrite,
  DomainRuleDetail,
  HtmlAttributeRuleDetail,
  HtmlTagRuleDetail,
  HiddenContentRuleDetail,
  KeywordRuleDetail,
  ObfuscationRuleDetail,
  RedirectRuleDetail
} from '@/api/types'

/**
 * Create/edit form for one detection rule. The shared fields (category,
 * severity, enable toggle, description) are identical across the seven
 * families; the family-specific field(s) switch on `family`, mirroring the
 * backend's per-family create/update serializers. Emits the write payload
 * and lets the panel talk to the store.
 */
const props = defineProps<{
  show: boolean
  family: ContentSecurityRuleFamily
  /** Detail row when editing, `null` when creating. */
  rule: ContentSecurityRuleDetail | null
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: ContentSecurityRuleWrite]
}>()

const form = reactive({
  value: '',
  matchType: 'WORD',
  patternType: 'ATTRIBUTE',
  mechanismType: 'JAVASCRIPT',
  indicator: 'HTML_ENTITY',
  minLength: 40,
  category: 'GAMBLING' as ContentSecurityRuleCategory,
  severity: 'MEDIUM' as ContentSecurityRuleSeverity,
  isEnabled: true,
  description: ''
})

const formError = ref('')

const meta = computed(() => RULE_FAMILY_META[props.family])
const isEditing = computed(() => !!props.rule)
const showValueInput = computed(() => props.family !== 'obfuscation')

watch(
  () => props.show,
  shown => {
    if (!shown) return
    formError.value = ''
    form.value = ''
    form.matchType = 'WORD'
    form.patternType = 'ATTRIBUTE'
    form.mechanismType = 'JAVASCRIPT'
    form.indicator = 'HTML_ENTITY'
    form.minLength = 40
    form.category = 'GAMBLING'
    form.severity = 'MEDIUM'
    form.isEnabled = true
    form.description = ''

    const rule = props.rule
    if (!rule) return

    form.category = rule.category
    form.severity = rule.severity
    form.isEnabled = rule.is_enabled
    form.description = rule.description

    // `rule` is the family union; each case only sees its own fields.
    switch (props.family) {
      case 'keyword': {
        const keyword = rule as KeywordRuleDetail
        form.value = keyword.keyword
        form.matchType = keyword.match_type
        break
      }
      case 'domain': {
        const domain = rule as DomainRuleDetail
        form.value = domain.domain
        form.matchType = domain.match_type
        break
      }
      case 'hidden-content':
        form.value = (rule as HiddenContentRuleDetail).pattern
        break
      case 'obfuscation': {
        const obfuscation = rule as ObfuscationRuleDetail
        form.indicator = obfuscation.indicator
        form.minLength = obfuscation.min_length || 40
        break
      }
      case 'redirect': {
        const redirect = rule as RedirectRuleDetail
        form.value = redirect.mechanism
        form.mechanismType = redirect.mechanism_type
        break
      }
      case 'html-tag':
        form.value = (rule as HtmlTagRuleDetail).tag
        break
      case 'html-attribute': {
        const attribute = rule as HtmlAttributeRuleDetail
        form.value = attribute.pattern
        form.patternType = attribute.pattern_type
        break
      }
    }
  }
)

function submit(): void {
  formError.value = ''

  if (showValueInput.value && !form.value.trim()) {
    formError.value = `A ${meta.value.singular} needs a ${meta.value.valueColumn.toLowerCase()}.`
    return
  }
  if (props.family === 'obfuscation' && form.indicator === 'BASE64') {
    const minLength = Number(form.minLength)
    if (!Number.isInteger(minLength) || minLength < 1) {
      formError.value = 'The minimum length must be a whole number of at least 1.'
      return
    }
  }

  const base = {
    category: form.category,
    severity: form.severity,
    is_enabled: form.isEnabled,
    description: form.description.trim()
  }

  let payload: ContentSecurityRuleWrite
  switch (props.family) {
    case 'keyword':
      payload = { ...base, keyword: form.value.trim(), match_type: form.matchType as 'WORD' | 'SUBSTRING' }
      break
    case 'domain':
      payload = { ...base, domain: form.value.trim(), match_type: form.matchType as 'EXACT' | 'SUBDOMAIN' }
      break
    case 'hidden-content':
      payload = { ...base, pattern: form.value.trim() }
      break
    case 'obfuscation':
      payload = form.indicator === 'BASE64'
        ? { ...base, indicator: form.indicator as 'BASE64', min_length: Number(form.minLength) }
        : { ...base, indicator: form.indicator as 'HTML_ENTITY' | 'PERCENT_ENCODING' | 'JS_ESCAPE' }
      break
    case 'redirect':
      payload = { ...base, mechanism: form.value.trim(), mechanism_type: form.mechanismType as 'JAVASCRIPT' | 'META_REFRESH' }
      break
    case 'html-tag':
      payload = { ...base, tag: form.value.trim() }
      break
    case 'html-attribute':
      payload = { ...base, pattern: form.value.trim(), pattern_type: form.patternType as 'ATTRIBUTE' | 'SCHEME' }
      break
  }

  emit('submit', payload)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="isEditing ? `Edit ${meta.label.replace(/s$/, '')}` : `New ${meta.singular}`"
    size="lg"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <div v-if="showValueInput">
        <FormInput
          v-model="form.value"
          :label="meta.valueColumn"
          :placeholder="meta.valuePlaceholder"
        />
        <p class="text-xs text-gray-500 mt-1">{{ meta.valueHint }}</p>
      </div>

      <div v-if="family === 'keyword'">
        <label class="block text-sm font-medium text-gray-700 mb-1">Match Type</label>
        <select
          v-model="form.matchType"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option v-for="option in KEYWORD_MATCH_TYPE_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
        <p class="text-xs text-gray-500 mt-1">Both types are matched case insensitively.</p>
      </div>

      <div v-else-if="family === 'domain'">
        <label class="block text-sm font-medium text-gray-700 mb-1">Match Type</label>
        <select
          v-model="form.matchType"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option v-for="option in DOMAIN_MATCH_TYPE_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div v-else-if="family === 'obfuscation'" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Indicator</label>
          <select
            v-model="form.indicator"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option v-for="option in OBFUSCATION_INDICATOR_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div v-if="form.indicator === 'BASE64'">
          <FormInput
            v-model="form.minLength"
            label="Minimum Payload Length"
            type="number"
            min="1"
          />
          <p class="text-xs text-gray-500 mt-1">
            Base64-like runs shorter than this are ignored. The backend default is 40.
          </p>
        </div>
      </div>

      <div v-else-if="family === 'redirect'">
        <label class="block text-sm font-medium text-gray-700 mb-1">Mechanism Type</label>
        <select
          v-model="form.mechanismType"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option v-for="option in REDIRECT_MECHANISM_TYPE_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div v-else-if="family === 'html-attribute'">
        <label class="block text-sm font-medium text-gray-700 mb-1">Pattern Type</label>
        <select
          v-model="form.patternType"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option v-for="option in HTML_ATTRIBUTE_PATTERN_TYPE_OPTIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            v-model="form.category"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option v-for="option in RULE_CATEGORY_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Severity</label>
          <select
            v-model="form.severity"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option v-for="option in RULE_SEVERITY_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          v-model="form.description"
          rows="3"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>

      <label class="flex items-center gap-2 text-sm text-gray-700">
        <input v-model="form.isEnabled" type="checkbox" class="rounded border-gray-300" />
        Evaluate this rule during scans
      </label>

      <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
      <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
      >
        {{ isEditing ? 'Save Changes' : 'Create Rule' }}
      </button>
    </template>
  </FormModal>
</template>
