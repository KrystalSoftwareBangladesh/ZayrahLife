import { describe, expect, it } from 'vitest'
import { formatApiError } from '@/utils/apiErrors'
import { apiError } from '../helpers'

describe('formatApiError', () => {
  it('prefers the backend detail string', () => {
    expect(formatApiError(apiError('boom', { detail: 'Product not found' }), 'fallback'))
      .toBe('Product not found')
  })

  it('falls back to the message field when detail is absent or blank', () => {
    expect(formatApiError(apiError('boom', { message: 'Payment declined' }), 'fallback'))
      .toBe('Payment declined')
    expect(formatApiError(apiError('boom', { detail: '   ', message: 'Payment declined' }), 'fallback'))
      .toBe('Payment declined')
  })

  it('extracts the first field-level error from an errors map', () => {
    const err = apiError('Invalid', {
      errors: {
        quantity: ['Must be greater than zero.'],
        address: ['Pick a delivery address.']
      }
    })
    expect(formatApiError(err, 'fallback')).toBe('Must be greater than zero.')
  })

  it('reads plain string values from an errors map', () => {
    const err = apiError('Invalid', {
      errors: { non_field_error: 'Coupon expired' }
    })
    expect(formatApiError(err, 'fallback')).toBe('Coupon expired')
  })

  it('reads a bare field-error map without an errors wrapper', () => {
    const err = apiError('Invalid', { email: ['Enter a valid email address.'] })
    expect(formatApiError(err, 'fallback')).toBe('Enter a valid email address.')
  })

  it('skips values that are not error messages and keeps scanning', () => {
    const err = apiError('Invalid', {
      errors: {
        code: 42,
        tags: [],
        notes: [7],
        quantity: ['Quantity is too high.']
      }
    })
    expect(formatApiError(err, 'fallback')).toBe('Quantity is too high.')
  })

  it('returns the error message when the payload carries no usable message', () => {
    expect(formatApiError(apiError('Network down', {}), 'fallback')).toBe('Network down')
    expect(formatApiError(apiError('Network down', { errors: {} }), 'fallback')).toBe('Network down')
    expect(formatApiError(apiError('Network down', { detail: 5 }), 'fallback')).toBe('Network down')
    expect(formatApiError(new Error('plain failure'), 'fallback')).toBe('plain failure')
  })

  it('falls back for non-ApiError values', () => {
    expect(formatApiError(null, 'fallback')).toBe('fallback')
    expect(formatApiError(undefined, 'fallback')).toBe('fallback')
    expect(formatApiError('a string', 'fallback')).toBe('fallback')
  })
})
