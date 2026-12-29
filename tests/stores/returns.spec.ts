import { describe, expect, it } from 'vitest'
import { returnRequestState } from '@/api/orders'

/**
 * issue #177 — returns & exchanges. The shared API exposes no customer
 * return surface (probe evidence in `src/api/orders.ts`), so the storefront
 * only maps order statuses to the support-handled returns UI. These tests
 * pin that mapping so nothing pretends a return can be requested anywhere
 * but through support.
 */
describe('returns mapping (issue #177)', () => {
  it('marks delivered orders eligible for a return request', () => {
    expect(returnRequestState('DELIVERED')).toBe('ELIGIBLE')
  })

  it('reports orders that were already returned', () => {
    expect(returnRequestState('RETURNED')).toBe('ALREADY_RETURNED')
  })

  it('leaves every other status unavailable', () => {
    for (const status of [
      'PENDING',
      'CONFIRMED',
      'PROCESSING',
      'PACKAGED',
      'SHIPPED',
      'OUT_OF_DELIVERY',
      'CANCELLED',
      '',
      '  '
    ]) {
      expect(returnRequestState(status)).toBe('UNAVAILABLE')
    }
  })

  it('accepts the lower-cased status keys the order store uses', () => {
    expect(returnRequestState('delivered')).toBe('ELIGIBLE')
    expect(returnRequestState('Delivered')).toBe('ELIGIBLE')
    expect(returnRequestState(' returned ')).toBe('ALREADY_RETURNED')
    expect(returnRequestState('shipped')).toBe('UNAVAILABLE')
  })
})
