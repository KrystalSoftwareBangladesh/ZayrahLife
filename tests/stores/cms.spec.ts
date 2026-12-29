import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { cmsPublicApi } from '@/api/cms'
import type { CmsPublicNavNode, CmsPublicPage } from '@/api/types'
import { normalizeCmsPath, useCmsStore } from '@/stores/cms'
import { flushAll } from '../helpers'

vi.mock('@/api/cms', () => ({
  cmsPublicApi: {
    getPage: vi.fn(),
    listPages: vi.fn(),
    getNavigation: vi.fn(),
    getSitemap: vi.fn(),
    getPreview: vi.fn()
  }
}))

function publishedPage(path: string): CmsPublicPage {
  return {
    id: 1,
    title: 'About',
    slug: 'about',
    path,
    template_key: 'about',
    seo_title: 'About — ZayrahLife',
    seo_description: '',
    meta_keywords: '',
    og_title: '',
    og_description: '',
    og_image: null,
    canonical_url: '',
    seo_noindex: false,
    seo_nofollow: false,
    sections: [
      {
        name: 'Hero',
        source: 'local',
        global_section: null,
        content: [{ heading: 'Hello' }]
      }
    ]
  }
}

function navNode(id: number, label: string, url: string): CmsPublicNavNode {
  return { id, label, slug: null, url, open_in_new_tab: false, children: [] }
}

describe('cms store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(cmsPublicApi.getPage).mockReset()
    vi.mocked(cmsPublicApi.getNavigation).mockReset()
  })

  it('normalizes route paths to backend tree paths', () => {
    expect(normalizeCmsPath('/about-us')).toBe('/about-us/')
    expect(normalizeCmsPath('/about-us/')).toBe('/about-us/')
    expect(normalizeCmsPath('/')).toBe('/')
    expect(normalizeCmsPath('about-us')).toBe('/about-us/')
  })

  it('resolves a published page by path and caches it', async () => {
    vi.mocked(cmsPublicApi.getPage).mockResolvedValue(publishedPage('/about-us/'))
    const cms = useCmsStore()

    await cms.fetchPage('/about-us')
    await flushAll()

    expect(cmsPublicApi.getPage).toHaveBeenCalledWith({ path: '/about-us/' })
    expect(cms.pageState('/about-us')).toBe('ready')
    expect(cms.page('/about-us/')?.title).toBe('About')
  })

  it('falls back to a slug lookup for a single-segment path and reports missing when nothing matches', async () => {
    vi.mocked(cmsPublicApi.getPage).mockImplementation(async params => {
      if (params.slug === 'about') return publishedPage('/about/')
      return null
    })
    const cms = useCmsStore()

    await cms.fetchPage('/about')
    expect(cms.pageState('/about')).toBe('ready')

    vi.mocked(cmsPublicApi.getPage).mockResolvedValue(null)
    await cms.fetchPage('/nothing-here')
    expect(cms.pageState('/nothing-here')).toBe('missing')
    expect(cms.page('/nothing-here')).toBeNull()
  })

  it('lands in the error state when the lookup fails beyond 404', async () => {
    vi.mocked(cmsPublicApi.getPage).mockRejectedValue({ message: 'boom', status: 500 })
    const cms = useCmsStore()

    await cms.fetchPage('/broken')

    expect(cms.pageState('/broken')).toBe('error')
    expect(cms.page('/broken')).toBeNull()
  })

  it('keeps navigation empty until fetched and degrades to no menu on failure', async () => {
    vi.mocked(cmsPublicApi.getNavigation).mockResolvedValue([navNode(1, 'Home', '/')])
    const cms = useCmsStore()

    expect(cms.navigation('header')).toEqual([])

    await cms.fetchNavigation('header')
    expect(cms.navigation('header')).toHaveLength(1)
    expect(cmsPublicApi.getNavigation).toHaveBeenCalledTimes(1)

    await cms.fetchNavigation('header')
    expect(cmsPublicApi.getNavigation).toHaveBeenCalledTimes(1)

    vi.mocked(cmsPublicApi.getNavigation).mockRejectedValue({ message: 'down', status: 500 })
    await cms.fetchNavigation('footer')
    expect(cms.navigation('footer')).toEqual([])
  })
})
