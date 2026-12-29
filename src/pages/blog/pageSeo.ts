/**
 * Document-head management for the storefront pages.
 *
 * This is a plain Vite SPA: there is no head manager (`useHead` is a Nuxt API
 * and nothing similar exists here), and `CmsContentPage` already drives
 * `document.title` directly. This small util is the app's head mechanism: it
 * upserts the title, meta description, robots, Open Graph and canonical tags
 * for the current page, replacing whatever it wrote for the previous page,
 * and `resetPageSeo` removes what it created.
 *
 * `index.html` ships without description/OG/canonical tags, so this util owns
 * those keys for the pages that use it.
 */
export interface PageSeoInput {
  /** Full document title, already resolved by the caller. */
  title: string
  /** Meta description (also `og:description`); the tags are dropped when omitted. */
  description?: string
  /** `og:image` URL; the tag is dropped when omitted or null. */
  image?: string | null
  /** Canonical/OG URL; defaults to the current location. */
  url?: string
  /** `og:type`; defaults to `website`. */
  type?: string
  /** Emit `noindex` in the robots meta. */
  noindex?: boolean
  /** Emit `nofollow` in the robots meta. */
  nofollow?: boolean
}

/** The title `index.html` ships with; restored by {@link resetPageSeo}. */
export const DEFAULT_PAGE_TITLE = 'ZayrahLife - E-Commerce'

const MANAGED_ATTR = 'data-page-seo'
const SITE_NAME = 'ZayrahLife'

function upsertMeta(key: string, content: string | null): void {
  const existing = document.head.querySelector(`meta[name="${key}"], meta[property="${key}"]`)
  if (content == null) {
    existing?.remove()
    return
  }
  const el = existing ?? document.createElement('meta')
  if (!existing) {
    el.setAttribute(key.startsWith('og:') ? 'property' : 'name', key)
    el.setAttribute(MANAGED_ATTR, '')
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href: string | null): void {
  const existing = document.head.querySelector('link[rel="canonical"]')
  if (href == null) {
    existing?.remove()
    return
  }
  const el = existing ?? document.createElement('link')
  if (!existing) {
    el.setAttribute('rel', 'canonical')
    el.setAttribute(MANAGED_ATTR, '')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function robotsContent(input: PageSeoInput): string | null {
  if (!input.noindex && !input.nofollow) return null
  return [input.noindex ? 'noindex' : 'index', input.nofollow ? 'nofollow' : 'follow'].join(', ')
}

/** Applies (or re-applies) the head tags of one page. */
export function applyPageSeo(input: PageSeoInput): void {
  const description = input.description?.trim() || null
  const url = input.url ?? window.location.href

  document.title = input.title
  upsertMeta('description', description)
  upsertMeta('robots', robotsContent(input))
  upsertMeta('og:site_name', SITE_NAME)
  upsertMeta('og:type', input.type || 'website')
  upsertMeta('og:title', input.title)
  upsertMeta('og:description', description)
  upsertMeta('og:url', url)
  upsertMeta('og:image', input.image || null)
  upsertCanonical(url)
}

/** Clears the managed head tags and restores the default document title. */
export function resetPageSeo(): void {
  document.title = DEFAULT_PAGE_TITLE
  document.head.querySelectorAll(`[${MANAGED_ATTR}]`).forEach(el => el.remove())
}
