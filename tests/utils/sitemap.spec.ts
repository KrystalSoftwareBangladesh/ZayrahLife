import { describe, expect, it } from 'vitest'
import {
  absoluteUrl,
  buildSitemapXml,
  escapeXml,
  sitemapPayloadToEntries
} from '@/utils/sitemap'
import type { SitemapUrlsResponse } from '@/api/types'

// XML entities are written as concatenations so they survive source
// tooling that decodes HTML entities in file writes.
const AMP = '&' + 'amp;'
const LT = '&' + 'lt;'
const GT = '&' + 'gt;'
const QUOT = '&' + 'quot;'
const APOS = '&' + 'apos;'

const SITE = 'https://zayrahlife.rkshaon.info'

function payload(overrides: Partial<SitemapUrlsResponse> = {}): SitemapUrlsResponse {
  return {
    products: [],
    categories: [],
    brands: [],
    blogs: [],
    ...overrides
  }
}

describe('sitemap escapeXml', () => {
  it('escapes the five XML entities', () => {
    expect(escapeXml(`&<>"'`)).toBe(`${AMP}${LT}${GT}${QUOT}${APOS}`)
    expect(escapeXml('a&b')).toBe(`a${AMP}b`)
  })
})

describe('sitemap absoluteUrl', () => {
  it('joins paths onto the site origin exactly once', () => {
    expect(absoluteUrl('/products', SITE)).toBe(`${SITE}/products`)
    expect(absoluteUrl('/products/', `${SITE}/`)).toBe(`${SITE}/products/`)
    expect(absoluteUrl('blog', SITE)).toBe(`${SITE}/blog`)
    expect(absoluteUrl('/', SITE)).toBe(`${SITE}/`)
  })
})

describe('buildSitemapXml', () => {
  it('renders a urlset with the sitemap namespace', () => {
    const xml = buildSitemapXml([{ loc: `${SITE}/products` }])

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml).toContain(`    <loc>${SITE}/products</loc>`)
    expect(xml.trimEnd().endsWith('</urlset>')).toBe(true)
    expect(xml).not.toContain('<lastmod>')
  })

  it('keeps valid lastmod values and drops unparseable ones', () => {
    const xml = buildSitemapXml([
      { loc: `${SITE}/products/shirt`, lastmod: '2026-02-25T13:20:24.560207Z' },
      { loc: `${SITE}/products/broken`, lastmod: 'not-a-date' },
      { loc: `${SITE}/products/none`, lastmod: null }
    ])

    expect(xml).toContain(`<lastmod>2026-02-25T13:20:24.560207Z</lastmod>`)
    expect(xml).not.toContain('not-a-date')
    expect((xml.match(/<lastmod>/g) ?? []).length).toBe(1)
  })

  it('escapes URL characters that are special in XML', () => {
    const xml = buildSitemapXml([{ loc: `${SITE}/products?category=a&b=c` }])

    expect(xml).toContain(`category=a${AMP}b=c`)
    expect(xml).not.toContain('category=a&b=c')
  })
})

describe('sitemapPayloadToEntries', () => {
  it('lists the static routes first, then products, categories and blogs', () => {
    const entries = sitemapPayloadToEntries(payload({
      products: [{ slug: 'linen-shirt', lastmod: '2026-01-01T00:00:00Z' }],
      categories: [{ slug: 'hijab', lastmod: '2026-02-25T13:20:24Z' }],
      blogs: [{ slug: 'style-guide', lastmod: '2026-03-01T00:00:00Z' }]
    }), SITE)

    expect(entries.map(entry => entry.loc)).toEqual([
      `${SITE}/`,
      `${SITE}/products`,
      `${SITE}/blog`,
      `${SITE}/products/linen-shirt`,
      `${SITE}/products?category=hijab`,
      `${SITE}/blog/style-guide`
    ])
    expect(entries[3].lastmod).toBe('2026-01-01T00:00:00Z')
    expect(entries[0].lastmod).toBeUndefined()
  })

  it('skips brands and empty slugs', () => {
    const entries = sitemapPayloadToEntries(payload({
      products: [
        { slug: '', lastmod: '2026-01-01T00:00:00Z' },
        { slug: '   ', lastmod: '2026-01-01T00:00:00Z' },
        { slug: 'kept', lastmod: '2026-01-01T00:00:00Z' }
      ],
      brands: [{ slug: 'nike', lastmod: '2026-01-01T00:00:00Z' }]
    }), SITE)

    const locs = entries.map(entry => entry.loc)
    expect(locs).toContain(`${SITE}/products/kept`)
    expect(locs.some(loc => loc.includes('nike'))).toBe(false)
    expect(locs).toHaveLength(4)
  })

  it('tolerates a payload with missing collections', () => {
    const entries = sitemapPayloadToEntries({} as SitemapUrlsResponse, SITE)
    expect(entries.map(entry => entry.loc)).toEqual([
      `${SITE}/`,
      `${SITE}/products`,
      `${SITE}/blog`
    ])
  })
})
