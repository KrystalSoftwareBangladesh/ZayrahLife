import { defineStore } from 'pinia'
import { ref } from 'vue'
import { contentSecurityApi } from '@/api/contentSecurity'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ContentFindingReviewStatus,
  ContentScanFindingDetail,
  ContentScanFindingListParams,
  ContentScanFindingListRow
} from '@/api/types'

/**
 * The review workflow, mirroring `content_security_api/services/review.py`:
 *
 *     PENDING -> FALSE_POSITIVE            (terminal)
 *     PENDING -> CONFIRMED -> RESOLVED     (terminal)
 *
 * Every other transition is refused by the backend with 400. The store
 * applies the same table before calling the API so a stale list row can
 * never send a doomed request, and so the UI can disable dead actions.
 */
export const FINDING_REVIEW_TRANSITIONS: Record<ContentFindingReviewStatus, ContentFindingReviewStatus[]> = {
  PENDING: ['FALSE_POSITIVE', 'CONFIRMED'],
  CONFIRMED: ['RESOLVED'],
  FALSE_POSITIVE: [],
  RESOLVED: []
}

/** May a finding move from `from` to `to` in the review workflow? */
export function findingTransitionAllowed(
  from: ContentFindingReviewStatus,
  to: ContentFindingReviewStatus
): boolean {
  return FINDING_REVIEW_TRANSITIONS[from].includes(to)
}

/** Human-readable refusal, matching the backend's validation message. */
export function findingTransitionError(from: ContentFindingReviewStatus, to: ContentFindingReviewStatus): string {
  return `A finding cannot move from ${from} to ${to}.`
}

/**
 * Findings produced by the scanner and their human review
 * (`/api/v1/content-security/findings/`).
 *
 * A finding is a detection, not a verdict: `reviewFinding` records
 * FALSE_POSITIVE or CONFIRMED on a PENDING finding, `resolveFinding` closes
 * a CONFIRMED one. Neither touches the scan's risk score or the content.
 * Successful actions patch the list row and open detail from the API's
 * response instead of refetching, so a filtered list stays where the
 * reviewer left it.
 */
export const useAdminContentSecurityFindingStore = defineStore('adminContentSecurityFindings', () => {
  const findings = ref<ContentScanFindingListRow[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<ContentScanFindingListParams>({})

  const currentFinding = ref<ContentScanFindingDetail | null>(null)
  const detailLoading = ref(false)
  const detailError = ref<string | null>(null)

  async function fetchFindings(params: ContentScanFindingListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await contentSecurityApi.findings.list({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      findings.value = response.results ?? []
      pagination.value = {
        count: response.count ?? findings.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch findings')
      findings.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchFindings({ page })
  }

  async function refresh(): Promise<void> {
    await fetchFindings({ page: pagination.value.page })
  }

  /** Loads one finding with its review record. */
  async function loadFinding(id: number): Promise<void> {
    detailLoading.value = true
    detailError.value = null
    try {
      currentFinding.value = await contentSecurityApi.findings.getById(id)
    } catch (err) {
      currentFinding.value = null
      detailError.value = formatApiError(err, 'Failed to load the finding')
    } finally {
      detailLoading.value = false
    }
  }

  function clearCurrentFinding(): void {
    currentFinding.value = null
    detailError.value = null
  }

  /** The status a transition starts from: the open detail, else the list row. */
  function currentStatusOf(id: number): ContentFindingReviewStatus | null {
    if (currentFinding.value?.id === id) return currentFinding.value.review_status
    return findings.value.find(finding => finding.id === id)?.review_status ?? null
  }

  /** Patches the list row and open detail with an authoritative response. */
  function applyFinding(detail: ContentScanFindingDetail): void {
    const row = findings.value.find(finding => finding.id === detail.id)
    if (row) {
      row.review_status = detail.review_status
      row.matched_value = detail.matched_value
      row.message = detail.message
    }
    if (currentFinding.value?.id === detail.id) {
      currentFinding.value = detail
    }
  }

  /**
   * Records a review decision on a PENDING finding: FALSE_POSITIVE when the
   * detection is harmless, CONFIRMED when it is genuinely suspicious.
   */
  async function reviewFinding(
    id: number,
    reviewStatus: 'FALSE_POSITIVE' | 'CONFIRMED',
    reviewNote = ''
  ): Promise<{ success: boolean; error?: string }> {
    error.value = null
    const from = currentStatusOf(id)
    if (from && !findingTransitionAllowed(from, reviewStatus)) {
      const message = findingTransitionError(from, reviewStatus)
      error.value = message
      return { success: false, error: message }
    }

    try {
      const detail = await contentSecurityApi.findings.review(id, {
        review_status: reviewStatus,
        review_note: reviewNote
      })
      applyFinding(detail)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to record the review')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Marks a CONFIRMED finding resolved once the content has been dealt with. */
  async function resolveFinding(
    id: number,
    reviewNote = ''
  ): Promise<{ success: boolean; error?: string }> {
    error.value = null
    const from = currentStatusOf(id)
    if (from && !findingTransitionAllowed(from, 'RESOLVED')) {
      const message = findingTransitionError(from, 'RESOLVED')
      error.value = message
      return { success: false, error: message }
    }

    try {
      const detail = await contentSecurityApi.findings.resolve(id, { review_note: reviewNote })
      applyFinding(detail)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to resolve the finding')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    findings,
    loading,
    error,
    pagination,
    filters,
    currentFinding,
    detailLoading,
    detailError,
    fetchFindings,
    setPage,
    refresh,
    loadFinding,
    clearCurrentFinding,
    reviewFinding,
    resolveFinding
  }
})
