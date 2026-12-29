import { defineStore } from 'pinia'
import { ref } from 'vue'
import { contentSecurityApi } from '@/api/contentSecurity'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ContentSecurityRuleDetail,
  ContentSecurityRuleFamily,
  ContentSecurityRuleParamsMap,
  ContentSecurityRuleRow,
  ContentSecurityRuleWrite,
  DetectionRuleSummary
} from '@/api/types'

interface RulePageState {
  count: number
  page: number
  pageSize: number
  hasNext: boolean
  hasPrevious: boolean
}

/** Union of the seven families' list-parameter shapes. */
export type ContentSecurityRuleParams = ContentSecurityRuleParamsMap[ContentSecurityRuleFamily]

export const CONTENT_SECURITY_RULE_FAMILIES: ContentSecurityRuleFamily[] = [
  'keyword',
  'domain',
  'hidden-content',
  'obfuscation',
  'redirect',
  'html-tag',
  'html-attribute'
]

function emptyPage(): RulePageState {
  return { count: 0, page: 1, pageSize: 20, hasNext: false, hasPrevious: false }
}

/**
 * Detection-rule CRUD for the seven content-security rule families.
 *
 * State is keyed by family, so the seven Detection Rules sub-tabs load and
 * refresh independently. Rows and payloads are the family unions; the API
 * layer (`src/api/contentSecurity.ts`) keeps the per-family precision.
 * Write actions refresh the family's list (the backend answers writes with
 * the lean create/update shape) and, where counts change, the summary
 * used by the tab badges.
 */
export const useAdminContentSecurityRuleStore = defineStore('adminContentSecurityRules', () => {
  const rules = ref<Record<ContentSecurityRuleFamily, ContentSecurityRuleRow[]>>({
    keyword: [],
    domain: [],
    'hidden-content': [],
    obfuscation: [],
    redirect: [],
    'html-tag': [],
    'html-attribute': []
  })
  const loading = ref<Record<ContentSecurityRuleFamily, boolean>>({
    keyword: false,
    domain: false,
    'hidden-content': false,
    obfuscation: false,
    redirect: false,
    'html-tag': false,
    'html-attribute': false
  })
  const error = ref<Partial<Record<ContentSecurityRuleFamily, string | null>>>({})
  const pagination = ref<Record<ContentSecurityRuleFamily, RulePageState>>({
    keyword: emptyPage(),
    domain: emptyPage(),
    'hidden-content': emptyPage(),
    obfuscation: emptyPage(),
    redirect: emptyPage(),
    'html-tag': emptyPage(),
    'html-attribute': emptyPage()
  })
  const filters = ref<Partial<Record<ContentSecurityRuleFamily, ContentSecurityRuleParams>>>({})

  const summary = ref<DetectionRuleSummary | null>(null)
  const summaryLoading = ref(false)
  const summaryError = ref<string | null>(null)

  /** Detail of the rule being edited (list rows omit `description`). */
  const currentRule = ref<ContentSecurityRuleDetail | null>(null)
  const detailLoading = ref(false)
  const detailError = ref<string | null>(null)

  async function fetchRules(
    family: ContentSecurityRuleFamily,
    params: ContentSecurityRuleParams = {}
  ): Promise<void> {
    loading.value[family] = true
    error.value[family] = null

    const merged: ContentSecurityRuleParams = { ...filters.value[family], ...params }
    filters.value[family] = merged

    try {
      const response = await contentSecurityApi.rules.list(family, {
        ...merged,
        page: merged.page || pagination.value[family].page,
        page_size: merged.page_size || pagination.value[family].pageSize
      })

      rules.value[family] = response.results ?? []
      pagination.value[family] = {
        count: response.count ?? rules.value[family].length,
        page: merged.page || pagination.value[family].page,
        pageSize: merged.page_size || pagination.value[family].pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value[family] = formatApiError(err, 'Failed to fetch rules')
      rules.value[family] = []
    } finally {
      loading.value[family] = false
    }
  }

  function setPage(family: ContentSecurityRuleFamily, page: number): void {
    void fetchRules(family, { ...filters.value[family], page })
  }

  async function refresh(family: ContentSecurityRuleFamily): Promise<void> {
    await fetchRules(family, { ...filters.value[family], page: pagination.value[family].page })
  }

  async function fetchSummary(): Promise<void> {
    summaryLoading.value = true
    summaryError.value = null
    try {
      summary.value = await contentSecurityApi.getDetectionRuleSummary()
    } catch (err) {
      summary.value = null
      summaryError.value = formatApiError(err, 'Failed to fetch the rule summary')
    } finally {
      summaryLoading.value = false
    }
  }

  /** Loads one rule's detail (the edit form reads `description` from it). */
  async function loadRule(family: ContentSecurityRuleFamily, id: number): Promise<void> {
    detailLoading.value = true
    detailError.value = null
    try {
      currentRule.value = await contentSecurityApi.rules.getById(family, id)
    } catch (err) {
      currentRule.value = null
      detailError.value = formatApiError(err, 'Failed to load the rule')
    } finally {
      detailLoading.value = false
    }
  }

  function clearCurrentRule(): void {
    currentRule.value = null
    detailError.value = null
  }

  async function createRule(
    family: ContentSecurityRuleFamily,
    data: ContentSecurityRuleWrite
  ): Promise<{ success: boolean; error?: string }> {
    error.value[family] = null
    try {
      await contentSecurityApi.rules.create(family, data)
      await refresh(family)
      await fetchSummary()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the rule')
      error.value[family] = message
      return { success: false, error: message }
    }
  }

  async function updateRule(
    family: ContentSecurityRuleFamily,
    id: number,
    data: Partial<ContentSecurityRuleWrite>
  ): Promise<{ success: boolean; error?: string }> {
    error.value[family] = null
    try {
      await contentSecurityApi.rules.update(family, id, data)
      await refresh(family)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to update the rule')
      error.value[family] = message
      return { success: false, error: message }
    }
  }

  async function deleteRule(
    family: ContentSecurityRuleFamily,
    id: number
  ): Promise<{ success: boolean; error?: string }> {
    error.value[family] = null
    try {
      await contentSecurityApi.rules.remove(family, id)
      await refresh(family)
      await fetchSummary()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the rule')
      error.value[family] = message
      return { success: false, error: message }
    }
  }

  return {
    rules,
    loading,
    error,
    pagination,
    filters,
    summary,
    summaryLoading,
    summaryError,
    currentRule,
    detailLoading,
    detailError,
    fetchRules,
    setPage,
    refresh,
    fetchSummary,
    loadRule,
    clearCurrentRule,
    createRule,
    updateRule,
    deleteRule
  }
})
