import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { requestLogsApi } from '@/api/requestLogs'
import { inventoryApi } from '@/api/inventory'
import { productImagesApi } from '@/api/productImages'
import {
  useAdminRequestLogStore,
  useAdminInventoryMovementStore,
  useAdminImageMaintenanceStore
} from '@/stores/admin/systemStore'
import { apiError } from '../helpers'
import type {
  InventoryMovement,
  PaginatedResponse,
  RequestLog,
  RequestLogDetail
} from '@/api/types'

vi.mock('@/api/requestLogs', () => ({
  requestLogsApi: { list: vi.fn(), getById: vi.fn() }
}))

vi.mock('@/api/inventory', () => ({
  inventoryApi: { listMovements: vi.fn() }
}))

vi.mock('@/api/productImages', () => ({
  productImagesApi: {
    bulkOptimize: vi.fn(),
    recalculateResolution: vi.fn(),
    recalculateResolutionStatus: vi.fn()
  }
}))

function log(id: number, path = '/api/v1/products/'): RequestLog {
  return {
    id,
    request_id: `req-${id}`,
    user: null,
    is_authenticated: false,
    anonymous_id: 'anon',
    ip_address: '127.0.0.1',
    client_type: 'BROWSER',
    request_method: 'GET',
    request_path: path,
    route_pattern: '/api/v1/products/',
    status_code: 200,
    is_success: true,
    outcome: 'SUCCESS',
    duration_ms: 12,
    request_size_bytes: 0,
    response_size_bytes: 512,
    exception_type: '',
    created_at: '2026-12-29T10:00:00Z'
  }
}

function movement(id: number): InventoryMovement {
  return {
    id,
    product_variant: 'SKU-1 / Red / M',
    quantity: -2,
    movement_type: 'SALE',
    reference_type: 'ORDER',
    reference_id: 42,
    created_at: '2026-12-29T10:00:00Z',
    created_by: 'Staff One'
  }
}

function page<T>(results: T[], count = results.length, hasNext = false): PaginatedResponse<T> {
  return { count, next: hasNext ? 'next' : null, previous: null, results }
}

describe('system tools stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('lists request logs with filters and pagination mapped', async () => {
    vi.mocked(requestLogsApi.list).mockResolvedValue(page([log(1)], 40, true))

    const store = useAdminRequestLogStore()
    await store.fetchLogs({ request_method: 'GET', status_code_min: 200, status_code_max: 299 })

    expect(requestLogsApi.list).toHaveBeenCalledWith(expect.objectContaining({
      request_method: 'GET',
      status_code_min: 200,
      status_code_max: 299,
      page: 1
    }))
    expect(store.logs).toHaveLength(1)
    expect(store.pagination.count).toBe(40)
    expect(store.pagination.hasNext).toBe(true)
  })

  it('loads a request log detail and surfaces load failures', async () => {
    const detail: RequestLogDetail = {
      ...log(1),
      forwarded_for: '',
      user_agent: 'Mozilla/5.0',
      browser: 'Firefox',
      browser_version: '130',
      operating_system: 'Linux',
      operating_system_version: '',
      device_type: 'DESKTOP',
      is_mobile: false,
      is_bot: false,
      bot_name: '',
      origin: '',
      referer: '',
      frontend_route: '/admin/request-logs',
      query_parameters: {},
      query_string: '',
      headers: {},
      is_multipart: false,
      files: [],
      file_count: 0,
      total_file_size_bytes: 0,
      started_at: '2026-12-29T10:00:00Z',
      completed_at: '2026-12-29T10:00:00Z',
      error_message: ''
    }
    vi.mocked(requestLogsApi.getById).mockResolvedValue(detail)

    const store = useAdminRequestLogStore()
    await store.fetchDetail(1)
    expect(store.detail?.user_agent).toBe('Mozilla/5.0')

    vi.mocked(requestLogsApi.getById).mockRejectedValue(apiError('Boom', null, 500))
    await store.fetchDetail(2)
    expect(store.detail).toBeNull()
    expect(store.detailError).toBe('Boom')
  })

  it('lists inventory movements read-only', async () => {
    vi.mocked(inventoryApi.listMovements).mockResolvedValue(page([movement(1)]))

    const store = useAdminInventoryMovementStore()
    await store.fetchMovements({ movement_type: 'SALE', product: 7 })

    expect(inventoryApi.listMovements).toHaveBeenCalledWith(expect.objectContaining({
      movement_type: 'SALE',
      product: 7
    }))
    expect(store.movements[0].quantity).toBe(-2)
  })

  it('runs bulk optimization with clear counts and refuses an empty selection', async () => {
    vi.mocked(productImagesApi.bulkOptimize).mockResolvedValue({
      total: 2,
      optimized: 1,
      skipped: 1,
      failed: 0,
      not_found: 0,
      results: []
    })

    const store = useAdminImageMaintenanceStore()
    const empty = await store.bulkOptimize([])
    expect(empty.success).toBe(false)
    expect(store.error).toBe('There are no images to optimize.')

    const result = await store.bulkOptimize([3, 4])
    expect(productImagesApi.bulkOptimize).toHaveBeenCalledWith([3, 4])
    expect(result.success).toBe(true)
    expect(result.message).toContain('Optimized 1, skipped 1')
  })

  it('starts the 202 resolution run and polls it to completion', async () => {
    vi.useFakeTimers()
    vi.mocked(productImagesApi.recalculateResolution).mockResolvedValue({
      run_id: 'run-1',
      queued: 5,
      batches: 1
    })
    vi.mocked(productImagesApi.recalculateResolutionStatus).mockResolvedValue({
      run_id: 'run-1',
      total: 5,
      processed: 5,
      updated: 5,
      failed: 0,
      completed: true
    })

    const store = useAdminImageMaintenanceStore()
    const result = await store.recalculateResolutions()

    expect(result.success).toBe(true)
    expect(result.message).toContain('queued')

    await vi.advanceTimersByTimeAsync(6_000)
    await vi.advanceTimersByTimeAsync(0)

    expect(productImagesApi.recalculateResolutionStatus).toHaveBeenCalledWith('run-1')
    expect(store.recalcStatus?.completed).toBe(true)
    expect(store.notice).toContain('Resolution recalculation finished')
  })
})
