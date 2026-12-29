import http from './http'
import type {
  ContentScanDetail,
  ContentScanFindingDetail,
  ContentScanFindingListParams,
  ContentScanFindingListRow,
  ContentScanFindingResolveRequest,
  ContentScanFindingReviewRequest,
  ContentScanListParams,
  ContentScanListRow,
  ContentScanRunRequest,
  ContentScanRunResult,
  ContentSecurityRuleDetailMap,
  ContentSecurityRuleFamily,
  ContentSecurityRuleParamsMap,
  ContentSecurityRuleRowMap,
  ContentSecurityRuleWriteMap,
  DetectionRuleSummary,
  PaginatedResponse
} from './types'

/**
 * Content security admin API (`/api/v1/content-security/*`).
 *
 * Endpoints (verified read-only against `content_security_api/urls/v1.py`):
 * - seven detection-rule families, each list/POST/GET/PATCH/DELETE with a
 *   family-specific field set on top of the shared `category` / `severity` /
 *   `is_enabled` / `description` body fields;
 * - `detection-rules/summary/` — rule counts for the tab badges;
 * - `scans/` — list/detail, `POST /scans/` to start a run (`201` counters;
 *   `POST /scans/{id}/rescan/` re-runs one target);
 * - `findings/` — list/detail, `review/` (`FALSE_POSITIVE` | `CONFIRMED`) and
 *   `resolve/` (CONFIRMED findings only).
 *
 * Rule writes answer with the create/update serializer's lean shape (plus
 * `id`), so the stores refresh their lists to read full rows back.
 */

const RULE_ENDPOINTS: Record<ContentSecurityRuleFamily, string> = {
  keyword: '/api/v1/content-security/keyword-rules/',
  domain: '/api/v1/content-security/domain-rules/',
  'hidden-content': '/api/v1/content-security/hidden-content-rules/',
  obfuscation: '/api/v1/content-security/obfuscation-rules/',
  redirect: '/api/v1/content-security/redirect-rules/',
  'html-tag': '/api/v1/content-security/html-tag-rules/',
  'html-attribute': '/api/v1/content-security/html-attribute-rules/'
}

const SCANS_BASE = '/api/v1/content-security/scans/'
const FINDINGS_BASE = '/api/v1/content-security/findings/'

function buildQuery(params: object): string {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })
  const queryStr = query.toString()
  return queryStr ? `?${queryStr}` : ''
}

function ruleUrl(family: ContentSecurityRuleFamily, id?: number): string {
  return id === undefined ? RULE_ENDPOINTS[family] : `${RULE_ENDPOINTS[family]}${id}/`
}

export const contentSecurityApi = {
  // ── Detection rules (the seven families) ─────────────────────

  rules: {
    list<K extends ContentSecurityRuleFamily>(
      family: K,
      params: ContentSecurityRuleParamsMap[K] = {}
    ): Promise<PaginatedResponse<ContentSecurityRuleRowMap[K]>> {
      return http.get<PaginatedResponse<ContentSecurityRuleRowMap[K]>>(
        `${ruleUrl(family)}${buildQuery(params)}`
      )
    },

    getById<K extends ContentSecurityRuleFamily>(
      family: K,
      id: number
    ): Promise<ContentSecurityRuleDetailMap[K]> {
      return http.get<ContentSecurityRuleDetailMap[K]>(ruleUrl(family, id))
    },

    create<K extends ContentSecurityRuleFamily>(
      family: K,
      data: ContentSecurityRuleWriteMap[K]
    ): Promise<ContentSecurityRuleWriteMap[K] & { id: number }> {
      return http.post<ContentSecurityRuleWriteMap[K] & { id: number }>(ruleUrl(family), data)
    },

    /** Partial update; the backend allows every write field to change. */
    update<K extends ContentSecurityRuleFamily>(
      family: K,
      id: number,
      data: Partial<ContentSecurityRuleWriteMap[K]>
    ): Promise<ContentSecurityRuleWriteMap[K] & { id: number }> {
      return http.patch<ContentSecurityRuleWriteMap[K] & { id: number }>(ruleUrl(family, id), data)
    },

    /** Soft delete (204). */
    remove(family: ContentSecurityRuleFamily, id: number): Promise<void> {
      return http.delete<void>(ruleUrl(family, id))
    }
  },

  /** Rule counts per family for the Detection Rules tab badges. */
  getDetectionRuleSummary(): Promise<DetectionRuleSummary> {
    return http.get<DetectionRuleSummary>('/api/v1/content-security/detection-rules/summary/')
  },

  // ── Scans ────────────────────────────────────────────────────

  scans: {
    list(params: ContentScanListParams = {}): Promise<PaginatedResponse<ContentScanListRow>> {
      return http.get<PaginatedResponse<ContentScanListRow>>(`${SCANS_BASE}${buildQuery(params)}`)
    },

    getById(id: number): Promise<ContentScanDetail> {
      return http.get<ContentScanDetail>(`${SCANS_BASE}${id}/`)
    },

    /** Starts a scan run; `201` with counters (and `scans` for an OBJECT run). */
    run(data: ContentScanRunRequest): Promise<ContentScanRunResult> {
      return http.post<ContentScanRunResult>(SCANS_BASE, data)
    },

    /** Re-runs the scanner over one scan's target, returning the detail. */
    rescan(id: number): Promise<ContentScanDetail> {
      return http.post<ContentScanDetail>(`${SCANS_BASE}${id}/rescan/`)
    }
  },

  // ── Findings ─────────────────────────────────────────────────

  findings: {
    list(params: ContentScanFindingListParams = {}): Promise<PaginatedResponse<ContentScanFindingListRow>> {
      return http.get<PaginatedResponse<ContentScanFindingListRow>>(`${FINDINGS_BASE}${buildQuery(params)}`)
    },

    getById(id: number): Promise<ContentScanFindingDetail> {
      return http.get<ContentScanFindingDetail>(`${FINDINGS_BASE}${id}/`)
    },

    /**
     * Records a review decision on a PENDING finding (FALSE_POSITIVE or
     * CONFIRMED). The backend refuses every other transition with 400.
     */
    review(id: number, data: ContentScanFindingReviewRequest): Promise<ContentScanFindingDetail> {
      return http.post<ContentScanFindingDetail>(`${FINDINGS_BASE}${id}/review/`, data)
    },

    /** Marks a CONFIRMED finding resolved (400 from any other state). */
    resolve(id: number, data: ContentScanFindingResolveRequest = {}): Promise<ContentScanFindingDetail> {
      return http.post<ContentScanFindingDetail>(`${FINDINGS_BASE}${id}/resolve/`, data)
    }
  }
}

export default contentSecurityApi
