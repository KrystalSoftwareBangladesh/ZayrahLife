import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { contentSecurityApi } from '@/api/contentSecurity'
import { useAdminContentSecurityScanStore } from '@/stores/admin/contentSecurityScanStore'
import { apiError } from '../helpers'
import type {
  ContentScanDetail,
  ContentScanFindingDetail,
  ContentScanListRow,
  ContentScanRunResult,
  PaginatedResponse
} from '@/api/types'

vi.mock('@/api/contentSecurity', () => ({
  contentSecurityApi: {
    scans: {
      list: vi.fn(),
      getById: vi.fn(),
      run: vi.fn(),
      rescan: vi.fn()
    }
  }
}))

function scanRow(id: number, riskScore = 20): ContentScanListRow {
  return {
    id,
    content_type: 'PRODUCT',
    object_id: 42,
    field_name: 'description',
    status: 'REVIEW',
    risk_score: riskScore,
    finding_count: 1,
    scanner_version: '1.0',
    scanned_at: '2026-12-29T10:00:00Z'
  }
}

function finding(id: number): ContentScanFindingDetail {
  return {
    id,
    scan: 5,
    content_type: 'PRODUCT',
    object_id: 42,
    field_name: 'description',
    detector: 'KEYWORD',
    rule_id_value: 3,
    rule_value: 'casino',
    category: 'GAMBLING',
    severity: 'HIGH',
    matched_value: 'best casino',
    message: 'Keyword detected',
    metadata: {},
    review_status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_note: '',
    created_at: '2026-12-29T10:00:00Z',
    updated_at: '2026-12-29T10:00:00Z'
  }
}

function scanDetail(id: number, riskScore = 20): ContentScanDetail {
  return {
    id,
    content_type: 'PRODUCT',
    object_id: 42,
    object_label: 'Blue Shirt',
    field_name: 'description',
    status: 'REVIEW',
    risk_score: riskScore,
    scanner_version: '1.0',
    content_hash: 'abc',
    scanned_at: '2026-12-29T10:00:00Z',
    created_at: '2026-12-29T10:00:00Z',
    updated_at: '2026-12-29T10:00:00Z',
    findings: [finding(1)]
  }
}

function runResult(scans: ContentScanListRow[]): ContentScanRunResult {
  return {
    scanned_objects: 1,
    scanned_fields: 3,
    flagged_fields: scans.length,
    total_findings: scans.length,
    status_counts: { REVIEW: scans.length },
    scans
  }
}

function page<T>(results: T[], count = results.length, hasNext = false): PaginatedResponse<T> {
  return { count, next: hasNext ? 'next' : null, previous: null, results }
}

describe('content security scan store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('lists scans with filters and pagination mapped', async () => {
    vi.mocked(contentSecurityApi.scans.list).mockResolvedValue(page([scanRow(5)], 9, true))

    const store = useAdminContentSecurityScanStore()
    await store.fetchScans({ content_type: 'PRODUCT', status: 'REVIEW' })

    expect(contentSecurityApi.scans.list).toHaveBeenCalledWith(expect.objectContaining({
      content_type: 'PRODUCT',
      status: 'REVIEW',
      page: 1
    }))
    expect(store.scans).toHaveLength(1)
    expect(store.pagination).toMatchObject({ count: 9, hasNext: true })
  })

  it('loads a scan detail with its findings', async () => {
    vi.mocked(contentSecurityApi.scans.getById).mockResolvedValue(scanDetail(5))

    const store = useAdminContentSecurityScanStore()
    await store.loadScan(5)

    expect(store.currentScan?.object_label).toBe('Blue Shirt')
    expect(store.currentScan?.findings).toHaveLength(1)

    vi.mocked(contentSecurityApi.scans.getById).mockRejectedValue(apiError('Missing', null, 404))
    await store.loadScan(6)

    expect(store.currentScan).toBeNull()
    expect(store.detailError).toBe('Missing')
  })

  it('stores the run counters and refreshes the list', async () => {
    vi.mocked(contentSecurityApi.scans.run).mockResolvedValue(runResult([scanRow(5)]))
    vi.mocked(contentSecurityApi.scans.list).mockResolvedValue(page([scanRow(5)]))

    const store = useAdminContentSecurityScanStore()
    const result = await store.runScan({ scan_type: 'OBJECT', content_type: 'PRODUCT', object_id: 42 })

    expect(result.success).toBe(true)
    expect(contentSecurityApi.scans.run).toHaveBeenCalledWith({
      scan_type: 'OBJECT',
      content_type: 'PRODUCT',
      object_id: 42
    })
    expect(store.runResult?.scanned_fields).toBe(3)
    expect(store.runResult?.status_counts).toEqual({ REVIEW: 1 })
    expect(store.scans).toHaveLength(1)
    expect(store.runLoading).toBe(false)
  })

  it('surfaces run failures without touching the list', async () => {
    vi.mocked(contentSecurityApi.scans.run).mockRejectedValue(
      apiError('This field is required.', { object_id: ['This field is required.'] }, 400)
    )

    const store = useAdminContentSecurityScanStore()
    const result = await store.runScan({ scan_type: 'OBJECT', content_type: 'PRODUCT' })

    expect(result).toEqual({ success: false, error: 'This field is required.' })
    expect(store.runError).toBe('This field is required.')
    expect(store.runResult).toBeNull()
  })

  it('rescans a target and patches the open detail and list row', async () => {
    vi.mocked(contentSecurityApi.scans.list).mockResolvedValue(page([scanRow(5)]))
    vi.mocked(contentSecurityApi.scans.getById).mockResolvedValue(scanDetail(5))
    vi.mocked(contentSecurityApi.scans.rescan).mockResolvedValue(scanDetail(5, 80))

    const store = useAdminContentSecurityScanStore()
    await store.fetchScans()
    await store.loadScan(5)

    const result = await store.rescan(5)

    expect(result.success).toBe(true)
    expect(contentSecurityApi.scans.rescan).toHaveBeenCalledWith(5)
    expect(store.currentScan?.risk_score).toBe(80)
    expect(store.scans[0].risk_score).toBe(80)
    expect(store.scans[0].finding_count).toBe(1)
  })

  it('surfaces rescan failures', async () => {
    vi.mocked(contentSecurityApi.scans.rescan).mockRejectedValue(apiError('Broken', null, 500))

    const store = useAdminContentSecurityScanStore()
    const result = await store.rescan(9)

    expect(result.success).toBe(false)
    expect(store.error).toBe('Broken')
  })
})
