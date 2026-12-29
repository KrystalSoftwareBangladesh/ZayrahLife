import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_RECENT_SEARCHES,
  RECENT_SEARCHES_KEY,
  clearRecentSearches,
  forgetRecentSearch,
  loadRecentSearches,
  recordRecentSearch,
  type SearchStorage
} from '@/components/search/recentSearches'

function memoryStorage(): SearchStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: key => {
      data.delete(key)
    }
  }
}

describe('recent searches', () => {
  let storage: ReturnType<typeof memoryStorage>

  beforeEach(() => {
    storage = memoryStorage()
  })

  it('records terms newest first, deduplicated case-insensitively', () => {
    expect(recordRecentSearch('Hijab', storage)).toEqual(['Hijab'])
    expect(recordRecentSearch('Abaya', storage)).toEqual(['Abaya', 'Hijab'])
    expect(recordRecentSearch('hijab', storage)).toEqual(['hijab', 'Abaya'])
  })

  it('trims terms, ignores blanks and caps the list', () => {
    expect(recordRecentSearch('   ', storage)).toEqual([])
    expect(storage.data.has(RECENT_SEARCHES_KEY)).toBe(false)

    for (const term of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
      recordRecentSearch(term, storage)
    }

    const list = loadRecentSearches(storage)
    expect(list).toHaveLength(MAX_RECENT_SEARCHES)
    expect(list[0]).toBe('g')
    expect(list).not.toContain('a')
  })

  it('forgets one term and clears all', () => {
    recordRecentSearch('one', storage)
    recordRecentSearch('two', storage)

    expect(forgetRecentSearch('ONE', storage)).toEqual(['two'])
    expect(loadRecentSearches(storage)).toEqual(['two'])

    clearRecentSearches(storage)
    expect(loadRecentSearches(storage)).toEqual([])
    expect(storage.data.has(RECENT_SEARCHES_KEY)).toBe(false)
  })

  it('survives corrupted storage payloads', () => {
    storage.setItem(RECENT_SEARCHES_KEY, 'not json')
    expect(loadRecentSearches(storage)).toEqual([])

    storage.setItem(RECENT_SEARCHES_KEY, '{"nope": true}')
    expect(loadRecentSearches(storage)).toEqual([])

    storage.setItem(RECENT_SEARCHES_KEY, '["ok", 42, "  "]')
    expect(loadRecentSearches(storage)).toEqual(['ok'])
  })

  it('works without any storage (in-memory only)', () => {
    expect(loadRecentSearches(null)).toEqual([])
    expect(recordRecentSearch('solo', null)).toEqual(['solo'])
    expect(recordRecentSearch('solo', null)).toEqual(['solo'])
  })
})
