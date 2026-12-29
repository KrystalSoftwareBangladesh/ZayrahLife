import type { LocationQuery, LocationQueryValue } from 'vue-router'

/**
 * Dashboard KPI drill-down query parsing (issue #170/#172).
 *
 * `AdminDashboardPage.vue` links every KPI / attention card to a list page
 * carrying `?status=`, `?date=`, `?range=`, `?search=` and `?attention=`.
 * These pure parsers turn those params into the list pages' initial filter
 * state (orders → `OrderListFilters`, customers → a joined-date window,
 * products → the catalog quality filters). They are intentionally pure and
 * `now`-injectable so the mapping is unit-testable offline.
 *
 * Anything unknown is ignored (fail-safe): a stale or hand-edited URL lands
 * on the full list rather than an error.
 */

/** The dashboard emits `?date=today` for the today's-orders KPI. */
const DATE_TODAY = 'today'

/** Attention vocabulary of the dashboard's "Needs attention" gaps. */
export type ProductAttentionGap =
  | 'no-image'
  | 'no-category'
  | 'zero-price'
  | 'out-of-stock'
  | 'no-brand'
  | 'needs-attention'

/** First value of a query param, ignoring empty and multi-value entries. */
function firstString(value: LocationQueryValue | LocationQueryValue[] | null): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  return trimmed === '' ? undefined : trimmed
}

/** Local `YYYY-MM-DD` of a date (the format `OrderListFilters` uses). */
function isoDate(now: Date): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function daysAgo(now: Date, days: number): Date {
  const copy = new Date(now.getTime())
  copy.setDate(copy.getDate() - days)
  return copy
}

export interface OrderListDrilldown {
  /** Initial `OrderListFilters` for the orders lists. */
  filters: {
    status?: string
    start_date?: string
    end_date?: string
  }
  /** True when at least one known param was present (drives the back-link). */
  active: boolean
}

/**
 * `?status=<STATUS>` (orders-by-status chips, pending/delivered KPIs) and
 * `?date=today` (today's-orders KPI → a one-day start/end window).
 */
export function parseOrderListQuery(
  query: LocationQuery,
  now: Date = new Date()
): OrderListDrilldown {
  const filters: OrderListDrilldown['filters'] = {}

  const status = firstString(query.status)
  if (status) filters.status = status

  const date = firstString(query.date)
  if (date && date.toLowerCase() === DATE_TODAY) {
    const today = isoDate(now)
    filters.start_date = today
    filters.end_date = today
  }

  return { filters, active: Object.keys(filters).length > 0 }
}

export interface CustomerListDrilldown {
  /** The joined-date window start (`YYYY-MM-DD`), `null` when no `range=`. */
  joinedAfter: string | null
  /** The window length in days (for the filter chip label), `null` when none. */
  rangeDays: number | null
  active: boolean
}

/**
 * `?range=<N>d` (the new-customers KPI). The customers list API has no
 * created-date filter (verified against `CustomerFilter`), so the page
 * applies this window client-side over the loaded rows — which are ordered
 * newest-first, so the window boundary is reached exactly as pages load.
 */
export function parseCustomerListQuery(
  query: LocationQuery,
  now: Date = new Date()
): CustomerListDrilldown {
  const range = firstString(query.range)
  const match = range ? /^(\d+)d$/i.exec(range) : null
  const days = match ? Number(match[1]) : 0

  if (!days || !Number.isFinite(days)) {
    return { joinedAfter: null, rangeDays: null, active: false }
  }

  return {
    joinedAfter: isoDate(daysAgo(now, days)),
    rangeDays: days,
    active: true
  }
}

export interface ProductListDrilldown {
  /** `?search=` (restock rows link with the product slug). */
  search?: string
  /** `?attention=` mapped onto the catalog quality filters. */
  filters: {
    missingImage: boolean
    missingCategory: boolean
    zeroPrice: boolean
    outOfStock: boolean
    noBrand: boolean
  }
  /**
   * `attention=needs-attention` is the OR of three gaps (no image, no
   * category, no brand — the backend overview's rule) and the products list
   * API cannot express an OR across filters. The page shows a note instead
   * of silently picking one gap.
   */
  needsAttentionNote: boolean
  active: boolean
}

const ATTENTION_FILTERS: Partial<
  Record<ProductAttentionGap, keyof ProductListDrilldown['filters']>
> = {
  'no-image': 'missingImage',
  'no-category': 'missingCategory',
  'zero-price': 'zeroPrice',
  'out-of-stock': 'outOfStock',
  'no-brand': 'noBrand'
}

/**
 * `?search=<slug>` (restock rows) and `?attention=<gap>` (catalog gaps) for
 * the products list. Unknown gap ids are ignored.
 */
export function parseProductListQuery(query: LocationQuery): ProductListDrilldown {
  const filters: ProductListDrilldown['filters'] = {
    missingImage: false,
    missingCategory: false,
    zeroPrice: false,
    outOfStock: false,
    noBrand: false
  }

  const search = firstString(query.search)

  let needsAttentionNote = false
  const attention = firstString(query.attention) as ProductAttentionGap | undefined
  if (attention === 'needs-attention') {
    needsAttentionNote = true
  } else if (attention) {
    const key = ATTENTION_FILTERS[attention]
    if (key) filters[key] = true
  }

  return {
    search,
    filters,
    needsAttentionNote,
    active: Boolean(search) || needsAttentionNote || Object.values(filters).some(Boolean)
  }
}
