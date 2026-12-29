/**
 * Central money/number/date formatting (issue #183).
 *
 * Every ৳/date/number rendered by the storefront or the admin panel goes
 * through these helpers, so the display currency, grouping and date styles
 * live in one code path. i18n readiness: the active locale and currency symbol
 * come from a single hook point (`configureFormat`), so a future locale bundle
 * only has to swap the settings — no template or component changes.
 */

export interface FormatSettings {
  /** BCP 47 locale driving `Intl` number/date output. */
  locale: string
  /** Display symbol for the store currency (Bangladeshi taka by default). */
  currencySymbol: string
  /** Optional IANA time zone for date rendering (default: the runtime's). */
  timeZone?: string
}

const DEFAULT_SETTINGS: FormatSettings = {
  locale: 'en-US',
  currencySymbol: '৳',
  timeZone: undefined
}

let activeSettings: FormatSettings = { ...DEFAULT_SETTINGS }

/** The one locale-bundle hook point: merge new locale/currency settings here. */
export function configureFormat(patch: Partial<FormatSettings>): void {
  activeSettings = { ...activeSettings, ...patch }
}

export function getFormatSettings(): Readonly<FormatSettings> {
  return { ...activeSettings }
}

/** Restores the defaults (tests, storybook-style sandboxes). */
export function resetFormatSettings(): void {
  activeSettings = { ...DEFAULT_SETTINGS }
}

/** Coerces backend values (`"12.50"`, `null`, `undefined`) to a number. */
export function toNumber(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

export interface MoneyOptions {
  /** Fraction digits (default 2, money convention). */
  decimals?: number
  /** Render the currency symbol (default `true`). */
  withSymbol?: boolean
  /** Overrides the active currency symbol for this call. */
  currencySymbol?: string
}

function formatDigits(value: number, minDecimals: number, maxDecimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals
  }).format(value)
}

/**
 * Money in the display currency, e.g. `formatMoney(1500)` → `৳1,500.00`.
 * The sign leads the symbol (`-৳4.00`), matching the long-standing template
 * convention of `-৳…` discount rows.
 */
export function formatMoney(
  value: number | string | null | undefined,
  options: MoneyOptions = {}
): string {
  const { decimals = 2, withSymbol = true, currencySymbol } = options
  const amount = toNumber(value)
  const symbol = withSymbol ? (currencySymbol ?? activeSettings.currencySymbol) : ''
  const sign = amount < 0 ? '-' : ''
  return `${sign}${symbol}${formatDigits(Math.abs(amount), decimals, decimals, activeSettings.locale)}`
}

export interface NumberOptions {
  /** Maximum fraction digits (default 0: counts and quantities). */
  decimals?: number
  /** Minimum fraction digits (default 0: no zero-padding). */
  minDecimals?: number
}

/** Locale-grouped number, e.g. `formatNumber(12345)` → `12,345`. */
export function formatNumber(
  value: number | string | null | undefined,
  options: NumberOptions = {}
): string {
  return formatDigits(
    toNumber(value),
    options.minDecimals ?? 0,
    options.decimals ?? 0,
    activeSettings.locale
  )
}

/**
 * Ratio → percent label, e.g. `formatPercent(0.08)` → `8%`. The input is a
 * 0–1 ratio (what `price / originalPrice` produces), not a pre-multiplied 8.
 */
export function formatPercent(
  ratio: number | string | null | undefined,
  options: NumberOptions = {}
): string {
  return `${formatNumber(toNumber(ratio) * 100, options)}%`
}

export interface DateOptions {
  /** Rendered for `null`/`undefined`/unparseable input (default `''`). */
  fallback?: string
  /** Overrides the active time zone for this call. */
  timeZone?: string
  /** Date length style (default `medium`: `Dec 29, 2026`). */
  dateStyle?: 'short' | 'medium' | 'long'
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Parses the date shapes the API sends. Date-only ISO strings (`2026-01-01`)
 * are calendar dates: they are built in local time so rendering does not shift
 * a day when the viewer sits in a different time zone than UTC.
 */
function parseDate(value: string | number | Date | null | undefined): Date | null {
  if (value == null || value === '') return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  const text = String(value)
  const dateOnly = DATE_ONLY_PATTERN.exec(text)
  if (dateOnly) {
    const [, year, month, day] = dateOnly
    return new Date(Number(year), Number(month) - 1, Number(day))
  }
  const parsed = new Date(text)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** Date label, e.g. `formatDate('2026-12-29')` → `Dec 29, 2026`. */
export function formatDate(
  value: string | number | Date | null | undefined,
  options: DateOptions = {}
): string {
  const parsed = parseDate(value)
  if (!parsed) return options.fallback ?? ''
  return new Intl.DateTimeFormat(activeSettings.locale, {
    dateStyle: options.dateStyle ?? 'medium',
    timeZone: options.timeZone ?? activeSettings.timeZone
  }).format(parsed)
}

/** Date + time label, e.g. `Dec 29, 2026, 9:41 AM`. */
export function formatDateTime(
  value: string | number | Date | null | undefined,
  options: DateOptions = {}
): string {
  const parsed = parseDate(value)
  if (!parsed) return options.fallback ?? ''
  return new Intl.DateTimeFormat(activeSettings.locale, {
    dateStyle: options.dateStyle ?? 'medium',
    timeStyle: 'short',
    timeZone: options.timeZone ?? activeSettings.timeZone
  }).format(parsed)
}
