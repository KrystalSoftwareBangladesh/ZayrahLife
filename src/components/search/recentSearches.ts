/**
 * Recent-search memory for the header search (issue #157).
 *
 * Pure helpers over an injectable `Storage`-like object so the logic is
 * unit-testable and the component stays presentational. The list is
 * trimmed, deduplicated case-insensitively, newest first and capped.
 */

export const RECENT_SEARCHES_KEY = 'zayrah.recent-searches'
export const MAX_RECENT_SEARCHES = 6

/** The slice of `Storage` this module needs (injectable for tests). */
export interface SearchStorage {
  getItem(_key: string): string | null
  setItem(_key: string, _value: string): void
  removeItem(_key: string): void
}

/** The default `localStorage`, guarded for non-browser contexts. */
function defaultStorage(): SearchStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function normalize(term: string): string {
  return term.trim()
}

/** The remembered terms, newest first. Never throws. */
export function loadRecentSearches(storage: SearchStorage | null = defaultStorage()): string[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(RECENT_SEARCHES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((term): term is string => typeof term === 'string' && normalize(term) !== '')
      .slice(0, MAX_RECENT_SEARCHES)
  } catch {
    return []
  }
}

/**
 * Remembers one term and returns the updated list: the term moves to
 * the front, older duplicates (same case-insensitive text) are dropped.
 */
export function recordRecentSearch(
  term: string,
  storage: SearchStorage | null = defaultStorage()
): string[] {
  const cleaned = normalize(term)
  if (cleaned === '') return loadRecentSearches(storage)

  const next = [
    cleaned,
    ...loadRecentSearches(storage).filter(
      existing => existing.toLowerCase() !== cleaned.toLowerCase()
    )
  ].slice(0, MAX_RECENT_SEARCHES)

  if (storage) {
    try {
      storage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next))
    } catch {
      // Storage full or blocked: the in-memory list still works.
    }
  }
  return next
}

/** Forgets one term and returns the updated list. */
export function forgetRecentSearch(
  term: string,
  storage: SearchStorage | null = defaultStorage()
): string[] {
  const cleaned = normalize(term).toLowerCase()
  const next = loadRecentSearches(storage).filter(existing => existing.toLowerCase() !== cleaned)
  if (storage) {
    try {
      storage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next))
    } catch {
      // Ignored; see recordRecentSearch.
    }
  }
  return next
}

/** Empties the remembered list. */
export function clearRecentSearches(storage: SearchStorage | null = defaultStorage()): void {
  if (!storage) return
  try {
    storage.removeItem(RECENT_SEARCHES_KEY)
  } catch {
    // Ignored; see recordRecentSearch.
  }
}
