import { describe, expect, it } from 'vitest'
import {
  parseCustomerListQuery,
  parseOrderListQuery,
  parseProductListQuery
} from '@/composables/useAdminDrilldownQuery'
import type { LocationQuery } from 'vue-router'

/**
 * Dashboard KPI drill-down query parsing (issue #172). The dashboard links
 * emit `?status=`, `?date=`, `?range=`, `?search=` and `?attention=`; these
 * tests pin the mapping onto list filter state, including the fail-safe
 * behaviour for unknown values.
 */

// Fixed "now": Tue Dec 29 2026 local time.
const NOW = new Date(2026, 11, 29)

describe('parseOrderListQuery', () => {
  it('maps ?status= onto the order status filter', () => {
    const result = parseOrderListQuery({ status: 'DELIVERED' }, NOW)
    expect(result.filters).toEqual({ status: 'DELIVERED' })
    expect(result.active).toBe(true)
  })

  it('maps ?date=today onto a one-day start/end window', () => {
    const result = parseOrderListQuery({ date: 'today' }, NOW)
    expect(result.filters).toEqual({ start_date: '2026-12-29', end_date: '2026-12-29' })
  })

  it('combines ?status= with ?date=today', () => {
    const result = parseOrderListQuery({ status: 'PENDING', date: 'today' }, NOW)
    expect(result.filters).toEqual({
      status: 'PENDING',
      start_date: '2026-12-29',
      end_date: '2026-12-29'
    })
  })

  it('ignores empty and unknown values', () => {
    expect(parseOrderListQuery({ status: '  ' }, NOW).active).toBe(false)
    expect(parseOrderListQuery({ date: 'yesterday' }, NOW).active).toBe(false)
    expect(parseOrderListQuery({}, NOW).active).toBe(false)
  })

  it('ignores non-string (multi-value) params except the first entry', () => {
    expect(parseOrderListQuery({ status: ['PENDING', 'SHIPPED'] }, NOW).filters.status).toBe('PENDING')
    expect(parseOrderListQuery({ status: [null] }, NOW).active).toBe(false)
    expect(parseOrderListQuery({ status: 12 as unknown as string }, NOW).active).toBe(false)
  })
})

describe('parseCustomerListQuery', () => {
  it('maps ?range=30d onto a joined-date window 30 days back', () => {
    const result = parseCustomerListQuery({ range: '30d' }, NOW)
    expect(result.joinedAfter).toBe('2026-11-29')
    expect(result.rangeDays).toBe(30)
    expect(result.active).toBe(true)
  })

  it('supports other day windows', () => {
    const result = parseCustomerListQuery({ range: '7d' }, NOW)
    expect(result.joinedAfter).toBe('2026-12-22')
    expect(result.rangeDays).toBe(7)
  })

  it('crosses month and year boundaries', () => {
    const result = parseCustomerListQuery({ range: '30d' }, new Date(2026, 0, 15))
    expect(result.joinedAfter).toBe('2025-12-16')
  })

  it('ignores empty, malformed and zero ranges', () => {
    for (const value of ['', 'month', '0d', '-5d', '30']) {
      const result = parseCustomerListQuery({ range: value }, NOW)
      expect(result.active).toBe(false)
      expect(result.joinedAfter).toBeNull()
    }
  })

  it('stays inactive without ?range=', () => {
    const result = parseCustomerListQuery({}, NOW)
    expect(result).toEqual({ joinedAfter: null, rangeDays: null, active: false })
  })
})

describe('parseProductListQuery', () => {
  it('passes ?search= through, trimmed', () => {
    const result = parseProductListQuery({ search: '  classic-hijab ' })
    expect(result.search).toBe('classic-hijab')
    expect(result.active).toBe(true)
  })

  const cases: Array<[string, string]> = [
    ['no-image', 'missingImage'],
    ['no-category', 'missingCategory'],
    ['zero-price', 'zeroPrice'],
    ['out-of-stock', 'outOfStock'],
    ['no-brand', 'noBrand']
  ]

  it.each(cases)('maps ?attention=%s onto the %s filter', (gap, key) => {
    const result = parseProductListQuery({ attention: gap })
    expect(result.filters).toEqual({
      missingImage: false,
      missingCategory: false,
      zeroPrice: false,
      outOfStock: false,
      noBrand: false,
      [key]: true
    })
    expect(result.active).toBe(true)
    expect(result.needsAttentionNote).toBe(false)
  })

  it('flags ?attention=needs-attention as a note instead of a filter', () => {
    const result = parseProductListQuery({ attention: 'needs-attention' })
    expect(result.needsAttentionNote).toBe(true)
    expect(Object.values(result.filters).some(Boolean)).toBe(false)
    expect(result.active).toBe(true)
  })

  it('combines ?search= with ?attention=', () => {
    const result = parseProductListQuery({ search: 'sku-1', attention: 'out-of-stock' })
    expect(result.search).toBe('sku-1')
    expect(result.filters.outOfStock).toBe(true)
    expect(result.active).toBe(true)
  })

  it('ignores unknown attention ids and empty params', () => {
    expect(parseProductListQuery({ attention: 'no-such-gap' }).active).toBe(false)
    expect(parseProductListQuery({ search: '   ' }).active).toBe(false)
    expect(parseProductListQuery({}).active).toBe(false)
  })

  it('ignores non-string (multi-value) params except the first entry', () => {
    const result = parseProductListQuery({ attention: ['no-image', 'no-brand'] })
    expect(result.filters.missingImage).toBe(true)
    expect(result.filters.noBrand).toBe(false)
    expect(parseProductListQuery({ attention: [null] }).active).toBe(false)
  })
})

describe('dashboard link compatibility', () => {
  it('accepts every query shape AdminDashboardPage emits', () => {
    const dashboardLinks: LocationQuery[] = [
      { status: 'DELIVERED' },
      { status: 'PENDING' },
      { date: 'today' },
      { range: '30d' },
      { search: 'some-product-slug' },
      { attention: 'out-of-stock' },
      { attention: 'zero-price' },
      { attention: 'no-image' },
      { attention: 'no-category' },
      { attention: 'no-brand' },
      { attention: 'needs-attention' }
    ]
    for (const query of dashboardLinks) {
      const order = parseOrderListQuery(query, NOW)
      const customers = parseCustomerListQuery(query, NOW)
      const products = parseProductListQuery(query)
      const anyActive = order.active || customers.active || products.active
      expect(anyActive, `unhandled dashboard query ${JSON.stringify(query)}`).toBe(true)
    }
  })
})
