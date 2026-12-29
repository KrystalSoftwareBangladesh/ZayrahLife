/**
 * The storefront SEO suite (issue #155).
 *
 * Two layers live here:
 *
 * 1. **Meta** — the head-management convention (title, description,
 *    robots, Open Graph, canonical) is implemented once in
 *    `src/pages/blog/pageSeo.ts` and re-exported so pages have a single
 *    `@/utils/seo` import for everything search-related.
 * 2. **JSON-LD** — schema.org structured-data builders plus the tiny
 *    per-page `<script type="application/ld+json">` injector that pairs
 *    with `applyPageSeo`: one script per key, replaced on navigation
 *    and cleared by `resetJsonLd`.
 *
 * Sitemap building lives in `@/utils/sitemap` and is wired to the build
 * in `vite.config.ts`.
 */
export { applyPageSeo, resetPageSeo, DEFAULT_PAGE_TITLE } from '@/pages/blog/pageSeo'
export type { PageSeoInput } from '@/pages/blog/pageSeo'

const JSON_LD_ATTR = 'data-page-json-ld'

/**
 * Upserts one named JSON-LD block in `<head>`; `null` removes it. Keys
 * are internal (`'organization'`, `'breadcrumb'`, …) and pages replace
 * their own blocks when the route data changes.
 */
export function setJsonLd(key: string, data: Record<string, unknown> | null): void {
  const existing = document.head.querySelector(`script[${JSON_LD_ATTR}="${key}"]`)
  if (data == null) {
    existing?.remove()
    return
  }

  const el = existing ?? document.createElement('script')
  if (!existing) {
    el.setAttribute('type', 'application/ld+json')
    el.setAttribute(JSON_LD_ATTR, key)
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(data)
}

/** Removes every JSON-LD block this module manages. */
export function resetJsonLd(): void {
  document.head.querySelectorAll(`script[${JSON_LD_ATTR}]`).forEach(el => el.remove())
}

export interface OrganizationJsonLdInput {
  /** Company display name. */
  name: string
  /** Absolute storefront URL. */
  url: string
  /** Absolute logo URL; omitted from the output when missing. */
  logoUrl?: string | null
}

/** schema.org `Organization` — the site's identity block. */
export function organizationJsonLd(input: OrganizationJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: input.name,
    url: input.url,
    ...(input.logoUrl ? { logo: input.logoUrl } : {})
  }
}

export interface WebSiteJsonLdInput {
  name: string
  /** Absolute storefront URL. */
  url: string
  /**
   * Absolute search-results template containing `{search_term_string}`,
   * e.g. `https://shop.example/products?search={search_term_string}`.
   * The `potentialAction` block is dropped when omitted.
   */
  searchUrlTemplate?: string
}

/** schema.org `WebSite`, with a `SearchAction` when a template is given. */
export function webSiteJsonLd(input: WebSiteJsonLdInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: input.name,
    url: input.url,
    ...(input.searchUrlTemplate
      ? {
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: input.searchUrlTemplate
            },
            'query-input': 'required name=search_term_string'
          }
        }
      : {})
  }
}

export interface BreadcrumbCrumb {
  name: string
  /** Absolute or root-relative URL of the crumb page. */
  url: string
}

/** schema.org `BreadcrumbList` in trail order (home first). */
export function breadcrumbJsonLd(crumbs: BreadcrumbCrumb[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url
    }))
  }
}

export interface ProductListItemInput {
  name: string
  /** Absolute or root-relative product URL. */
  url: string
  image?: string | null
  /** Current selling price; the offer block is dropped when omitted. */
  price?: number | null
  /** ISO 4217 code; defaults to `BDT`. */
  currency?: string
}

/** schema.org `ItemList` of `Product`s for catalog/listing pages. */
export function productItemListJsonLd(items: ProductListItemInput[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        name: item.name,
        url: item.url,
        ...(item.image ? { image: item.image } : {}),
        ...(typeof item.price === 'number' && Number.isFinite(item.price)
          ? {
              offers: {
                '@type': 'Offer',
                price: item.price,
                priceCurrency: item.currency || 'BDT',
                availability: 'https://schema.org/InStock'
              }
            }
          : {})
      }
    }))
  }
}
