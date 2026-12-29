import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { contentSecurityApi } from '@/api/contentSecurity'
import {
  FINDING_REVIEW_TRANSITIONS,
  findingTransitionAllowed,
  findingTransitionError,
  useAdminContentSecurityFindingStore
} from '@/stores/admin/contentSecurityFindingStore'
import { apiError } from '../helpers'
import type {
  ContentFindingReviewStatus,
  ContentScanFindingDetail,
  ContentScanFindingListRow,
  PaginatedResponse
} from '@/api/types'

vi.mock('@/api/contentSecurity', () => ({
  contentSecurityApi: {
    findings: {
      list: vi.fn(),
      getById: vi.fn(),
      review: vi.fn(),
      resolve: vi.fn()
    }
  }
}))

function row(id: number, reviewStatus: ContentFindingReviewStatus = 'PENDING'): ContentScanFindingListRow {
  return {
    id,
    scan: 7,
    content_type: 'PRODUCT',
    object_id: 42,
    field_name: 'description',
    detector: 'KEYWORD',
    category: 'GAMBLING',
    severity: 'HIGH',
    rule_value: 'casino',
    matched_value: 'best casino',
    message: 'Keyword detected',
    review_status: reviewStatus,
    created_at: '2026-12-29T10:00:00Z'
  }
}

function detail(id: number, reviewStatus: ContentFindingReviewStatus = 'PENDING'): ContentScanFindingDetail {
  return {
    ...row(id, reviewStatus),
    rule_id_value: 3,
    metadata: { keyword: 'casino' },
    reviewed_by: null,
    reviewed_at: null,
    review_note: '',
    updated_at: '2026-12-29T10:00:00Z'
  }
}

function page<T>(results: T[], count = results.length, hasNext = false): PaginatedResponse<T> {
  return { count, next: hasNext ? 'next' : null, previous: null, results }
}

describe('content security finding store — review workflow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  describe('transition table', () => {
    it('allows exactly PENDING->FALSE_POSITIVE, PENDING->CONFIRMED and CONFIRMED->RESOLVED', () => {
      expect(FINDING_REVIEW_TRANSITIONS).toEqual({
        PENDING: ['FALSE_POSITIVE', 'CONFIRMED'],
        CONFIRMED: ['RESOLVED'],
        FALSE_POSITIVE: [],
        RESOLVED: []
      })

      expect(findingTransitionAllowed('PENDING', 'FALSE_POSITIVE')).toBe(true)
      expect(findingTransitionAllowed('PENDING', 'CONFIRMED')).toBe(true)
      expect(findingTransitionAllowed('CONFIRMED', 'RESOLVED')).toBe(true)

      expect(findingTransitionAllowed('PENDING', 'RESOLVED')).toBe(false)
      expect(findingTransitionAllowed('CONFIRMED', 'FALSE_POSITIVE')).toBe(false)
      expect(findingTransitionAllowed('CONFIRMED', 'CONFIRMED')).toBe(false)
      expect(findingTransitionAllowed('FALSE_POSITIVE', 'CONFIRMED')).toBe(false)
      expect(findingTransitionAllowed('FALSE_POSITIVE', 'RESOLVED')).toBe(false)
      expect(findingTransitionAllowed('RESOLVED', 'RESOLVED')).toBe(false)
    })

    it('formats the refusal message like the backend validation error', () => {
      expect(findingTransitionError('PENDING', 'RESOLVED')).toBe(
        'A finding cannot move from PENDING to RESOLVED.'
      )
    })
  })

  it('lists findings with filters and pagination mapped', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(1)], 31, true))

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings({ review_status: 'PENDING', severity: 'HIGH' })

    expect(contentSecurityApi.findings.list).toHaveBeenCalledWith(
      expect.objectContaining({ review_status: 'PENDING', severity: 'HIGH', page: 1 })
    )
    expect(store.findings).toHaveLength(1)
    expect(store.pagination).toMatchObject({ count: 31, page: 1, hasNext: true })
  })

  it('surfaces list failures and clears the rows', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockRejectedValue(
      apiError('No permission', { detail: 'No permission' }, 403)
    )

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    expect(store.error).toBe('No permission')
    expect(store.findings).toHaveLength(0)
    expect(store.loading).toBe(false)
  })

  it('loads a finding detail and records load failures', async () => {
    vi.mocked(contentSecurityApi.findings.getById).mockResolvedValue(detail(5, 'CONFIRMED'))

    const store = useAdminContentSecurityFindingStore()
    await store.loadFinding(5)

    expect(store.currentFinding?.id).toBe(5)
    expect(store.currentFinding?.review_status).toBe('CONFIRMED')

    vi.mocked(contentSecurityApi.findings.getById).mockRejectedValue(apiError('Missing', null, 404))
    await store.loadFinding(6)

    expect(store.currentFinding).toBeNull()
    expect(store.detailError).toBe('Missing')
  })

  it('records FALSE_POSITIVE on a pending finding and patches the row and detail', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(1)]))
    vi.mocked(contentSecurityApi.findings.getById).mockResolvedValue(detail(1))
    vi.mocked(contentSecurityApi.findings.review).mockResolvedValue(detail(1, 'FALSE_POSITIVE'))

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()
    await store.loadFinding(1)

    const result = await store.reviewFinding(1, 'FALSE_POSITIVE', 'Looks fine')

    expect(result.success).toBe(true)
    expect(contentSecurityApi.findings.review).toHaveBeenCalledWith(1, {
      review_status: 'FALSE_POSITIVE',
      review_note: 'Looks fine'
    })
    expect(store.findings[0].review_status).toBe('FALSE_POSITIVE')
    expect(store.currentFinding?.review_status).toBe('FALSE_POSITIVE')
  })

  it('records CONFIRMED on a pending finding', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(2)]))
    vi.mocked(contentSecurityApi.findings.review).mockResolvedValue(detail(2, 'CONFIRMED'))

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    const result = await store.reviewFinding(2, 'CONFIRMED')

    expect(result.success).toBe(true)
    expect(contentSecurityApi.findings.review).toHaveBeenCalledWith(2, {
      review_status: 'CONFIRMED',
      review_note: ''
    })
    expect(store.findings[0].review_status).toBe('CONFIRMED')
  })

  it('resolves a confirmed finding', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(3, 'CONFIRMED')]))
    vi.mocked(contentSecurityApi.findings.resolve).mockResolvedValue(detail(3, 'RESOLVED'))

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    const result = await store.resolveFinding(3, 'Content cleaned up')

    expect(result.success).toBe(true)
    expect(contentSecurityApi.findings.resolve).toHaveBeenCalledWith(3, {
      review_note: 'Content cleaned up'
    })
    expect(store.findings[0].review_status).toBe('RESOLVED')
    expect(contentSecurityApi.findings.review).not.toHaveBeenCalled()
  })

  it('refuses PENDING->RESOLVED without calling the API', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(4)]))

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    const result = await store.resolveFinding(4)

    expect(result).toEqual({
      success: false,
      error: 'A finding cannot move from PENDING to RESOLVED.'
    })
    expect(contentSecurityApi.findings.resolve).not.toHaveBeenCalled()
    expect(store.error).toBe('A finding cannot move from PENDING to RESOLVED.')
    expect(store.findings[0].review_status).toBe('PENDING')
  })

  it('refuses any review move out of FALSE_POSITIVE or RESOLVED', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(
      page([row(5, 'FALSE_POSITIVE'), row(6, 'RESOLVED')])
    )

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    const falsePositive = await store.reviewFinding(5, 'CONFIRMED')
    const resolved = await store.reviewFinding(6, 'CONFIRMED')
    const resolvedAgain = await store.resolveFinding(6)

    expect(falsePositive.error).toBe('A finding cannot move from FALSE_POSITIVE to CONFIRMED.')
    expect(resolved.error).toBe('A finding cannot move from RESOLVED to CONFIRMED.')
    expect(resolvedAgain.error).toBe('A finding cannot move from RESOLVED to RESOLVED.')
    expect(contentSecurityApi.findings.review).not.toHaveBeenCalled()
    expect(contentSecurityApi.findings.resolve).not.toHaveBeenCalled()
  })

  it('refuses a review decision from CONFIRMED that is not RESOLVED', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(7, 'CONFIRMED')]))

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    const result = await store.reviewFinding(7, 'FALSE_POSITIVE')

    expect(result.error).toBe('A finding cannot move from CONFIRMED to FALSE_POSITIVE.')
    expect(contentSecurityApi.findings.review).not.toHaveBeenCalled()
  })

  it('lets the server answer when the local status is unknown (stale row)', async () => {
    vi.mocked(contentSecurityApi.findings.review).mockResolvedValue(detail(8, 'FALSE_POSITIVE'))

    const store = useAdminContentSecurityFindingStore()

    const result = await store.reviewFinding(8, 'FALSE_POSITIVE')

    expect(result.success).toBe(true)
    expect(contentSecurityApi.findings.review).toHaveBeenCalledTimes(1)
  })

  it('surfaces a server-side transition refusal and keeps the status', async () => {
    vi.mocked(contentSecurityApi.findings.list).mockResolvedValue(page([row(9, 'CONFIRMED')]))
    vi.mocked(contentSecurityApi.findings.resolve).mockRejectedValue(
      apiError('A finding cannot move from CONFIRMED to RESOLVED.', {
        detail: 'A finding cannot move from CONFIRMED to RESOLVED.'
      }, 400)
    )

    const store = useAdminContentSecurityFindingStore()
    await store.fetchFindings()

    const result = await store.resolveFinding(9)

    expect(result.success).toBe(false)
    expect(store.error).toBe('A finding cannot move from CONFIRMED to RESOLVED.')
    expect(store.findings[0].review_status).toBe('CONFIRMED')
  })

  it('sends the review note along with the decision', async () => {
    vi.mocked(contentSecurityApi.findings.getById).mockResolvedValue(detail(10))
    vi.mocked(contentSecurityApi.findings.review).mockResolvedValue({
      ...detail(10, 'CONFIRMED'),
      review_note: 'Escalated to legal'
    })

    const store = useAdminContentSecurityFindingStore()
    await store.loadFinding(10)

    await store.reviewFinding(10, 'CONFIRMED', 'Escalated to legal')

    expect(store.currentFinding?.review_note).toBe('Escalated to legal')
  })
})
