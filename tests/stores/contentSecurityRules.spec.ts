import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { contentSecurityApi } from '@/api/contentSecurity'
import {
  CONTENT_SECURITY_RULE_FAMILIES,
  useAdminContentSecurityRuleStore
} from '@/stores/admin/contentSecurityRuleStore'
import { apiError } from '../helpers'
import type {
  DetectionRuleSummary,
  KeywordRuleDetail,
  KeywordRuleRow,
  PaginatedResponse
} from '@/api/types'

vi.mock('@/api/contentSecurity', () => ({
  contentSecurityApi: {
    rules: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn()
    },
    getDetectionRuleSummary: vi.fn()
  }
}))

function keywordRow(id: number, keyword = 'casino'): KeywordRuleRow {
  return {
    id,
    category: 'GAMBLING',
    severity: 'HIGH',
    is_enabled: true,
    is_active: true,
    created_at: '2026-12-29T10:00:00Z',
    keyword,
    match_type: 'WORD'
  }
}

function keywordDetail(id: number): KeywordRuleDetail {
  return {
    ...keywordRow(id),
    description: 'Gambling keyword',
    updated_at: '2026-12-29T10:00:00Z',
    created_by: 'admin',
    updated_by: 'admin'
  }
}

function summary(count = 3): DetectionRuleSummary {
  return {
    keyword_rules: count,
    domain_rules: 1,
    hidden_content_rules: 0,
    obfuscation_rules: 0,
    redirect_rules: 0,
    html_attribute_rules: 2,
    html_tag_rules: 1,
    total: count + 4
  }
}

function page<T>(results: T[], count = results.length, hasNext = false): PaginatedResponse<T> {
  return { count, next: hasNext ? 'next' : null, previous: null, results }
}

describe('content security rule store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads the summary for the tab badges', async () => {
    vi.mocked(contentSecurityApi.getDetectionRuleSummary).mockResolvedValue(summary())

    const store = useAdminContentSecurityRuleStore()
    await store.fetchSummary()

    expect(store.summary?.keyword_rules).toBe(3)
    expect(store.summary?.total).toBe(7)
  })

  it('records summary failures', async () => {
    vi.mocked(contentSecurityApi.getDetectionRuleSummary).mockRejectedValue(apiError('Nope', null, 500))

    const store = useAdminContentSecurityRuleStore()
    await store.fetchSummary()

    expect(store.summary).toBeNull()
    expect(store.summaryError).toBe('Nope')
  })

  it('fetches one family into its own slot and keeps the others untouched', async () => {
    vi.mocked(contentSecurityApi.rules.list).mockResolvedValue(page([keywordRow(1)], 12, true))

    const store = useAdminContentSecurityRuleStore()
    await store.fetchRules('keyword', { search: 'cas', page: 1 })

    expect(contentSecurityApi.rules.list).toHaveBeenCalledWith('keyword', expect.objectContaining({
      search: 'cas',
      page: 1
    }))
    expect(store.rules.keyword).toHaveLength(1)
    expect(store.rules.domain).toHaveLength(0)
    expect(store.pagination.keyword).toMatchObject({ count: 12, page: 1, hasNext: true })
  })

  it('keeps every family addressable', () => {
    const store = useAdminContentSecurityRuleStore()
    for (const family of CONTENT_SECURITY_RULE_FAMILIES) {
      expect(Array.isArray(store.rules[family])).toBe(true)
      expect(store.pagination[family].page).toBe(1)
    }
  })

  it('creates a rule, then refreshes the family list and the summary', async () => {
    vi.mocked(contentSecurityApi.rules.create).mockResolvedValue({
      id: 9,
      category: 'GAMBLING',
      severity: 'HIGH',
      is_enabled: true,
      description: '',
      keyword: 'casino',
      match_type: 'WORD'
    })
    vi.mocked(contentSecurityApi.rules.list).mockResolvedValue(page([keywordRow(9)]))
    vi.mocked(contentSecurityApi.getDetectionRuleSummary).mockResolvedValue(summary(4))

    const store = useAdminContentSecurityRuleStore()
    const payload = {
      category: 'GAMBLING' as const,
      severity: 'HIGH' as const,
      is_enabled: true,
      description: '',
      keyword: 'casino',
      match_type: 'WORD' as const
    }

    const result = await store.createRule('keyword', payload)

    expect(result.success).toBe(true)
    expect(contentSecurityApi.rules.create).toHaveBeenCalledWith('keyword', payload)
    expect(contentSecurityApi.rules.list).toHaveBeenCalledWith('keyword', expect.anything())
    expect(store.summary?.keyword_rules).toBe(4)
    expect(store.rules.keyword).toHaveLength(1)
  })

  it('updates a rule and surfaces field-level errors', async () => {
    vi.mocked(contentSecurityApi.rules.update).mockRejectedValue(
      apiError('Bad request', { errors: { keyword: ['This field is required.'] } }, 400)
    )

    const store = useAdminContentSecurityRuleStore()
    const result = await store.updateRule('keyword', 2, { keyword: '' })

    expect(result.success).toBe(false)
    expect(result.error).toBe('This field is required.')
    expect(store.error.keyword).toBe('This field is required.')
  })

  it('deletes a rule, then refreshes the family list and the summary', async () => {
    vi.mocked(contentSecurityApi.rules.remove).mockResolvedValue(undefined)
    vi.mocked(contentSecurityApi.rules.list).mockResolvedValue(page([]))
    vi.mocked(contentSecurityApi.getDetectionRuleSummary).mockResolvedValue(summary(0))

    const store = useAdminContentSecurityRuleStore()
    const result = await store.deleteRule('keyword', 2)

    expect(result.success).toBe(true)
    expect(contentSecurityApi.rules.remove).toHaveBeenCalledWith('keyword', 2)
    expect(contentSecurityApi.rules.list).toHaveBeenCalledTimes(1)
    expect(contentSecurityApi.getDetectionRuleSummary).toHaveBeenCalledTimes(1)
  })

  it('loads a rule detail for the edit form', async () => {
    vi.mocked(contentSecurityApi.rules.getById).mockResolvedValue(keywordDetail(3))

    const store = useAdminContentSecurityRuleStore()
    await store.loadRule('keyword', 3)

    expect(contentSecurityApi.rules.getById).toHaveBeenCalledWith('keyword', 3)
    expect(store.currentRule?.id).toBe(3)

    store.clearCurrentRule()
    expect(store.currentRule).toBeNull()
  })

  it('surfaces list failures per family', async () => {
    vi.mocked(contentSecurityApi.rules.list).mockRejectedValue(apiError('Broken', null, 500))

    const store = useAdminContentSecurityRuleStore()
    await store.fetchRules('domain')

    expect(store.error.domain).toBe('Broken')
    expect(store.rules.domain).toHaveLength(0)
    expect(store.loading.domain).toBe(false)
  })
})
