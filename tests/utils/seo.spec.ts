import { beforeEach, describe, expect, it } from 'vitest'
import {
  breadcrumbJsonLd,
  organizationJsonLd,
  productItemListJsonLd,
  resetJsonLd,
  setJsonLd,
  webSiteJsonLd
} from '@/utils/seo'

function jsonLdScripts(): Element[] {
  return Array.from(document.head.querySelectorAll('script[data-page-json-ld]'))
}

describe('setJsonLd', () => {
  beforeEach(() => {
    resetJsonLd()
  })

  it('injects one typed script per key and replaces its content in place', () => {
    setJsonLd('organization', organizationJsonLd({ name: 'ZayrahLife', url: 'https://shop.example' }))
    setJsonLd('breadcrumb', breadcrumbJsonLd([{ name: 'Home', url: 'https://shop.example/' }]))

    expect(jsonLdScripts()).toHaveLength(2)

    setJsonLd('organization', { '@context': 'https://schema.org', '@type': 'Organization', name: 'Renamed' })
    const scripts = jsonLdScripts()
    expect(scripts).toHaveLength(2)

    const organization = scripts.find(
      el => el.getAttribute('data-page-json-ld') === 'organization'
    ) as Element
    expect(organization.getAttribute('type')).toBe('application/ld+json')
    expect(JSON.parse(organization.textContent ?? '{}').name).toBe('Renamed')
  })

  it('removes a block when the data is null and clears everything on reset', () => {
    setJsonLd('breadcrumb', { '@type': 'BreadcrumbList' })
    setJsonLd('organization', { '@type': 'Organization' })
    setJsonLd('breadcrumb', null)

    expect(jsonLdScripts()).toHaveLength(1)

    resetJsonLd()
    expect(jsonLdScripts()).toHaveLength(0)
  })
})

describe('JSON-LD builders', () => {
  it('builds Organization with and without a logo', () => {
    expect(organizationJsonLd({ name: 'ZayrahLife', url: 'https://shop.example' })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'ZayrahLife',
      url: 'https://shop.example'
    })

    expect(
      organizationJsonLd({
        name: 'ZayrahLife',
        url: 'https://shop.example',
        logoUrl: 'https://shop.example/logo.png'
      }).logo
    ).toBe('https://shop.example/logo.png')
  })

  it('emits a SearchAction only when a search template is given', () => {
    const without = webSiteJsonLd({ name: 'ZayrahLife', url: 'https://shop.example' })
    expect(without.potentialAction).toBeUndefined()

    const withSearch = webSiteJsonLd({
      name: 'ZayrahLife',
      url: 'https://shop.example',
      searchUrlTemplate: 'https://shop.example/products?search={search_term_string}'
    })
    const action = withSearch.potentialAction as Record<string, unknown>
    expect(action['@type']).toBe('SearchAction')
    expect(action['query-input']).toBe('required name=search_term_string')
  })

  it('numbers breadcrumbs in trail order', () => {
    const ld = breadcrumbJsonLd([
      { name: 'Home', url: 'https://shop.example/' },
      { name: 'Products', url: 'https://shop.example/products' }
    ])

    expect(ld.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://shop.example/' },
      { '@type': 'ListItem', position: 2, name: 'Products', item: 'https://shop.example/products' }
    ])
  })

  it('nests Products in an ItemList and only offers priced items', () => {
    const ld = productItemListJsonLd([
      { name: 'Linen Shirt', url: 'https://shop.example/products/linen-shirt', price: 1200, image: '/img.png' },
      { name: 'Unpriced', url: 'https://shop.example/products/unpriced' }
    ])

    const items = ld.itemListElement as Array<Record<string, unknown>>
    const first = items[0].item as Record<string, unknown>
    expect(first['@type']).toBe('Product')
    expect(first.offers).toEqual({
      '@type': 'Offer',
      price: 1200,
      priceCurrency: 'BDT',
      availability: 'https://schema.org/InStock'
    })

    const second = items[1].item as Record<string, unknown>
    expect(second['@type']).toBe('Product')
    expect(second.offers).toBeUndefined()
  })
})
