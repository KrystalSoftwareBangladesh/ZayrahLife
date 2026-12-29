import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyPageSeo, DEFAULT_PAGE_TITLE, resetPageSeo } from '@/pages/blog/pageSeo'

/**
 * The head util used by the blog pages (this SPA has no head manager, so the
 * pages manage `document.title` and the meta tags directly). It lives beside
 * the blog pages under `src/pages/blog/`; this spec follows the batch test
 * glob `tests/stores/blog*.spec.ts`.
 */

function metaContent(key: string): string | null {
  return (
    document.head
      .querySelector(`meta[name="${key}"], meta[property="${key}"]`)
      ?.getAttribute('content') ?? null
  )
}

function metaCount(key: string): number {
  return document.head.querySelectorAll(`meta[name="${key}"], meta[property="${key}"]`).length
}

describe('blog page head tags', () => {
  beforeEach(() => {
    resetPageSeo()
  })

  afterEach(() => {
    resetPageSeo()
  })

  it('writes the title, description, OG and canonical tags', () => {
    applyPageSeo({
      title: 'Skin Care Guide | ZayrahLife',
      description: 'All about skin care.',
      image: 'https://cdn.example.com/cover.jpg',
      type: 'article',
      url: 'https://shop.example.com/blog/skin-care'
    })

    expect(document.title).toBe('Skin Care Guide | ZayrahLife')
    expect(metaContent('description')).toBe('All about skin care.')
    expect(metaContent('og:site_name')).toBe('ZayrahLife')
    expect(metaContent('og:type')).toBe('article')
    expect(metaContent('og:title')).toBe('Skin Care Guide | ZayrahLife')
    expect(metaContent('og:description')).toBe('All about skin care.')
    expect(metaContent('og:image')).toBe('https://cdn.example.com/cover.jpg')
    expect(metaContent('og:url')).toBe('https://shop.example.com/blog/skin-care')
    expect(
      document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')
    ).toBe('https://shop.example.com/blog/skin-care')
  })

  it('emits a robots meta only when the post asks for one', () => {
    applyPageSeo({ title: 'Indexed', url: 'https://shop.example.com/blog/a' })
    expect(metaContent('robots')).toBeNull()

    applyPageSeo({
      title: 'Hidden',
      url: 'https://shop.example.com/blog/a',
      noindex: true,
      nofollow: true
    })
    expect(metaContent('robots')).toBe('noindex, nofollow')

    applyPageSeo({ title: 'Indexed again', url: 'https://shop.example.com/blog/a' })
    expect(metaContent('robots')).toBeNull()
  })

  it('replaces the previous page tags instead of stacking new ones', () => {
    applyPageSeo({ title: 'One', description: 'First', url: 'https://shop.example.com/blog/one' })
    applyPageSeo({ title: 'Two', description: 'Second', url: 'https://shop.example.com/blog/two' })

    expect(document.title).toBe('Two')
    expect(metaCount('description')).toBe(1)
    expect(metaCount('og:title')).toBe(1)
    expect(metaContent('description')).toBe('Second')
    expect(metaContent('og:title')).toBe('Two')
  })

  it('drops the description and image tags when the page has none', () => {
    applyPageSeo({ title: 'With', description: 'Some', image: 'https://cdn.example.com/a.jpg' })
    applyPageSeo({ title: 'Without' })

    expect(metaContent('description')).toBeNull()
    expect(metaContent('og:description')).toBeNull()
    expect(metaContent('og:image')).toBeNull()
  })

  it('restores the default title and removes the managed tags on reset', () => {
    applyPageSeo({
      title: 'Skin Care Guide | ZayrahLife',
      description: 'All about skin care.',
      image: 'https://cdn.example.com/cover.jpg',
      url: 'https://shop.example.com/blog/skin-care'
    })

    resetPageSeo()

    expect(document.title).toBe(DEFAULT_PAGE_TITLE)
    expect(metaContent('description')).toBeNull()
    expect(metaContent('og:title')).toBeNull()
    expect(metaContent('og:image')).toBeNull()
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull()
  })
})
