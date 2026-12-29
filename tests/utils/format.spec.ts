import { afterEach, describe, expect, it } from 'vitest'
import {
  configureFormat,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatPercent,
  getFormatSettings,
  resetFormatSettings,
  toNumber
} from '@/utils/format'

afterEach(() => {
  resetFormatSettings()
})

describe('toNumber', () => {
  it('coerces the API value shapes to numbers', () => {
    expect(toNumber(12.5)).toBe(12.5)
    expect(toNumber('12.5')).toBe(12.5)
    expect(toNumber(null)).toBe(0)
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber('')).toBe(0)
    expect(toNumber('abc')).toBe(0)
    expect(toNumber(Number.NaN)).toBe(0)
  })
})

describe('formatMoney', () => {
  it('renders the currency symbol with grouped 2-decimal amounts', () => {
    expect(formatMoney(1500)).toBe('৳1,500.00')
    expect(formatMoney(12.5)).toBe('৳12.50')
    expect(formatMoney(0)).toBe('৳0.00')
  })

  it('coerces backend strings and blanks', () => {
    expect(formatMoney('1500.5')).toBe('৳1,500.50')
    expect(formatMoney(null)).toBe('৳0.00')
    expect(formatMoney(undefined)).toBe('৳0.00')
    expect(formatMoney('nonsense')).toBe('৳0.00')
  })

  it('keeps the minus sign before the symbol (discount rows)', () => {
    expect(formatMoney(-4)).toBe('-৳4.00')
    expect(formatMoney('-4')).toBe('-৳4.00')
  })

  it('honours the decimal and symbol options', () => {
    expect(formatMoney(1500, { decimals: 0 })).toBe('৳1,500')
    expect(formatMoney(1500, { withSymbol: false })).toBe('1,500.00')
    expect(formatMoney(1500, { currencySymbol: '$' })).toBe('$1,500.00')
  })
})

describe('formatNumber', () => {
  it('groups digits and defaults to whole numbers', () => {
    expect(formatNumber(12345)).toBe('12,345')
    expect(formatNumber(1234.567)).toBe('1,235')
    expect(formatNumber('42')).toBe('42')
  })

  it('accepts explicit fraction digits', () => {
    expect(formatNumber(1234.567, { decimals: 2 })).toBe('1,234.57')
    expect(formatNumber(1.5, { decimals: 10 })).toBe('1.5')
    expect(formatNumber(1.5, { decimals: 2, minDecimals: 2 })).toBe('1.50')
  })
})

describe('formatPercent', () => {
  it('formats a 0-1 ratio as a percent label', () => {
    expect(formatPercent(0.08)).toBe('8%')
    expect(formatPercent(0.125, { decimals: 1 })).toBe('12.5%')
    expect(formatPercent(0)).toBe('0%')
  })
})

describe('formatDate', () => {
  it('renders calendar dates without UTC day-shift', () => {
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026')
    expect(formatDate('2026-12-29')).toBe('Dec 29, 2026')
  })

  it('supports date-style overrides', () => {
    expect(formatDate('2026-01-01', { dateStyle: 'long' })).toBe('January 1, 2026')
    expect(formatDate('2026-01-01', { dateStyle: 'short' })).toBe('1/1/26')
  })

  it('returns the fallback for blank or unparseable input', () => {
    expect(formatDate(null)).toBe('')
    expect(formatDate(undefined)).toBe('')
    expect(formatDate('')).toBe('')
    expect(formatDate('not-a-date')).toBe('')
    expect(formatDate('not-a-date', { fallback: '—' })).toBe('—')
  })
})

describe('formatDateTime', () => {
  it('renders date and time from local-time ISO strings', () => {
    expect(formatDateTime('2026-01-01T13:45:00')).toBe('Jan 1, 2026, 1:45 PM')
  })

  it('returns the fallback for blank or unparseable input', () => {
    expect(formatDateTime(null)).toBe('')
    expect(formatDateTime('nope', { fallback: '-' })).toBe('-')
  })
})

describe('configureFormat', () => {
  it('swaps locale settings from the single hook point', () => {
    configureFormat({ currencySymbol: '$' })
    expect(formatMoney(1500)).toBe('$1,500.00')
    expect(getFormatSettings().currencySymbol).toBe('$')
    expect(getFormatSettings().locale).toBe('en-US')
  })
})
