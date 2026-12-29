// Type-only, relative import on purpose: this module is compiled by both
// tsconfig.json and the vite.config project (tsconfig.node.json), which
// has no `@/` path mapping. Type imports erase at runtime.
import type {
  SitemapUrlEntry,
  SitemapUrlsResponse
} from '../api/types'

/**
 * Sitemap building for the storefront.
 *
 * The app is a plain Vite SPA with no server to render `sitemap.xml`
 * on request, so the file is produced at build time (the small plugin
 * in `vite.config.ts`) from the public `GET /api/v1/seo/sitemap-urls/`
 * payload. Everything here is pure so it can be unit-tested offline.
 */

/** One `<url>` row of the sitemap. */
export interface SitemapEntry {
  /** Absolute URL (`https://…`). */
  loc: string
  /** W3C datetime or date; dropped when missing or unparseable. */
  lastmod?: string | null
}

/**
 * The always-indexable storefront surfaces. Query-free and stable;
 * every dynamic entry is appended after these.
 */
export const SITEMAP_STATIC_ROUTES: readonly string[] = [
  '/',
  '/products',
  '/blog'
]

/** Escapes the five XML entities; sitemap URLs must be valid XML text.
 *  (Entities are written as concatenations so they survive source tooling
 *  that decodes HTML entities in file writes.) */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&' + 'amp;')
    .replace(/</g, '&' + 'lt;')
    .replace(/>/g, '&' + 'gt;')
    .replace(/"/g, '&' + 'quot;')
    .replace(/'/g, '&' + 'apos;')
}

/** Joins a path onto the site origin exactly once. */
export function absoluteUrl(path: string, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  return path.startsWith('/') ? `${base}${path}` : `${base}/${path}`
}

function toLastmod(value: string | null | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  return trimmed !== '' && !Number.isNaN(Date.parse(trimmed)) ? trimmed : null
}

function entryFor(path: string, siteUrl: string, lastmod?: string | null): SitemapEntry {
  const entry: SitemapEntry = { loc: absoluteUrl(path, siteUrl) }
  const mod = toLastmod(lastmod)
  if (mod) entry.lastmod = mod
  return entry
}

/** Serialises entries as a `urlset` document (sitemap protocol 0.9). */
export function buildSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map(entry => {
    const lastmod = toLastmod(entry.lastmod)
    return [
      '  <url>',
      `    <loc>${escapeXml(entry.loc)}</loc>`,
      ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
      '  </url>'
    ].join('\n')
  })

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    ''
  ].join('\n')
}

/**
 * Maps one slug collection into sitemap rows. `prefix` is the URL part
 * before the slug (`/products/`, `/products?category=`, `/blog/`);
 * `encode` percent-encapsulates the slug for query-string prefixes.
 */
function entriesFromRows(
  rows: SitemapUrlEntry[] | undefined,
  siteUrl: string,
  prefix: string,
  encode = false
): SitemapEntry[] {
  return (rows ?? [])
    .filter(row => row && typeof row.slug === 'string' && row.slug.trim() !== '')
    .map(row => {
      const slug = row.slug.trim()
      return entryFor(`${prefix}${encode ? encodeURIComponent(slug) : slug}`, siteUrl, row.lastmod)
    })
}

/**
 * Turns the sitemap-urls payload into sitemap rows: the static routes
 * first, then products (`/products/<slug>`), categories (the catalog's
 * `?category=<slug>` deep link) and blog posts (`/blog/<slug>`).
 *
 * `brands` is deliberately skipped: no storefront route addresses a
 * brand today (the catalog filters brands by id, which the payload does
 * not carry), so brand rows would be dead URLs.
 */
export function sitemapPayloadToEntries(
  payload: SitemapUrlsResponse,
  siteUrl: string
): SitemapEntry[] {
  return [
    ...SITEMAP_STATIC_ROUTES.map(route => entryFor(route, siteUrl)),
    ...entriesFromRows(payload?.products, siteUrl, '/products/'),
    ...entriesFromRows(payload?.categories, siteUrl, '/products?category=', true),
    ...entriesFromRows(payload?.blogs, siteUrl, '/blog/')
  ]
}
