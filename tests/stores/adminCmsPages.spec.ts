import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { cmsPagesApi, cmsPublicApi } from '@/api/cms'
import type { CmsPageDetail, CmsPageListRow, CmsPageRevision } from '@/api/types'
import { statusOf, useAdminCmsPageStore } from '@/stores/admin/cmsPageStore'
import { apiError, flushAll } from '../helpers'

vi.mock('@/api/cms', () => ({
  cmsPagesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    publish: vi.fn(),
    unpublish: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
    revisions: vi.fn(),
    rollback: vi.fn(),
    previewToken: vi.fn(),
    addSection: vi.fn(),
    getSection: vi.fn(),
    updateSection: vi.fn(),
    removeSection: vi.fn(),
    duplicateSection: vi.fn(),
    reorderSections: vi.fn()
  },
  cmsPublicApi: { getPreview: vi.fn() },
  cmsSectionsApi: { list: vi.fn(), create: vi.fn() },
  cmsSectionTypesApi: { list: vi.fn() }
}))

function listRow(id: number, overrides: Partial<CmsPageListRow> = {}): CmsPageListRow {
  return {
    id,
    title: `Page ${id}`,
    slug: `page-${id}`,
    url_path: `/page-${id}/`,
    template_key: 'blank',
    live: false,
    has_unpublished_changes: false,
    archived_at: null,
    last_published_at: null,
    ...overrides
  }
}

function detail(id: number, overrides: Partial<CmsPageDetail> = {}): CmsPageDetail {
  return {
    ...listRow(id),
    template_key: 'blank',
    draft_title: '',
    seo_title: '',
    seo_description: '',
    meta_keywords: '',
    og_title: '',
    og_description: '',
    og_image: null,
    canonical_url: '',
    seo_noindex: false,
    seo_nofollow: false,
    first_published_at: null,
    latest_revision_created_at: null,
    latest_revision_id: null,
    owner: null,
    go_live_at: null,
    expire_at: null,
    expired: false,
    sections: [],
    ...overrides
  }
}

describe('admin cms pages store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(cmsPagesApi.list).mockReset().mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [listRow(1)]
    })
    vi.mocked(cmsPagesApi.getById).mockReset().mockResolvedValue(detail(1))
    vi.mocked(cmsPublicApi.getPreview).mockReset()
  })

  it('derives the display status only from backend fields', () => {
    expect(statusOf(listRow(1))).toBe('DRAFT')
    expect(statusOf(listRow(1, { live: true }))).toBe('LIVE')
    expect(statusOf(listRow(1, { live: true, has_unpublished_changes: true }))).toBe('CHANGES')
    expect(statusOf(listRow(1, { live: true, archived_at: '2026-01-01T00:00:00Z' }))).toBe('ARCHIVED')
  })

  it('fetches pages with the server-side search and pages through them', async () => {
    const store = useAdminCmsPageStore()

    await store.fetchPages({ search: 'about' })
    expect(cmsPagesApi.list).toHaveBeenCalledWith({ search: 'about', page: 1, page_size: 20 })
    expect(store.pages).toHaveLength(1)

    await store.fetchPages({ page: 2 })
    expect(cmsPagesApi.list).toHaveBeenLastCalledWith({ search: 'about', page: 2, page_size: 20 })
  })

  it('filters status and archived client-side over the fetched rows', async () => {
    vi.mocked(cmsPagesApi.list).mockResolvedValue({
      count: 3,
      next: null,
      previous: null,
      results: [
        listRow(1),
        listRow(2, { live: true }),
        listRow(3, { archived_at: '2026-01-01T00:00:00Z' })
      ]
    })
    const store = useAdminCmsPageStore()
    await store.fetchPages()

    expect(store.visiblePages).toHaveLength(3)
    store.setFilters({ archived: 'active' })
    expect(store.visiblePages.map(page => page.id)).toEqual([1, 2])
    store.setFilters({ archived: '', status: 'LIVE' })
    expect(store.visiblePages.map(page => page.id)).toEqual([2])
  })

  it('runs lifecycle actions and keeps the open detail in sync', async () => {
    vi.mocked(cmsPagesApi.publish).mockResolvedValue(detail(1, { live: true }))
    const store = useAdminCmsPageStore()
    await store.fetchPageDetail(1)

    const result = await store.runLifecycle('publish', 1)

    expect(result.success).toBe(true)
    expect(cmsPagesApi.publish).toHaveBeenCalledWith(1)
    expect(store.detail?.live).toBe(true)
  })

  it('refreshes the page detail after a composition mutation', async () => {
    vi.mocked(cmsPagesApi.addSection).mockResolvedValue({
      id: 9,
      name: 'Hero',
      global_section: null,
      content: [{ type: 'hero_banner', value: {} }],
      archived_at: null,
      sort_order: 0
    })
    const store = useAdminCmsPageStore()

    const result = await store.addSection(1, { name: 'Hero', content: [{ type: 'hero_banner', value: {} }] })

    expect(result.success).toBe(true)
    expect(cmsPagesApi.addSection).toHaveBeenCalled()
    expect(cmsPagesApi.getById).toHaveBeenCalledWith(1)
  })

  it('mints a preview token and renders the public preview', async () => {
    vi.mocked(cmsPagesApi.previewToken).mockResolvedValue({ token: 'tok', revision_id: 3, expires_in: 600 })
    vi.mocked(cmsPublicApi.getPreview).mockResolvedValue({
      id: 1,
      title: 'Page 1',
      slug: 'page-1',
      path: '/page-1/',
      template_key: 'blank',
      seo_title: '',
      seo_description: '',
      meta_keywords: '',
      og_title: '',
      og_description: '',
      canonical_url: '',
      seo_noindex: false,
      seo_nofollow: false,
      sections: []
    })
    const store = useAdminCmsPageStore()

    const result = await store.previewPage(1)

    expect(result.success).toBe(true)
    expect(cmsPagesApi.previewToken).toHaveBeenCalledWith(1, {})
    expect(cmsPublicApi.getPreview).toHaveBeenCalledWith('tok')
  })

  it('rolls back with { revision_id } and surfaces failures', async () => {
    const revision: CmsPageRevision = { id: 7, created_at: '2026-01-01T00:00:00Z', user: 'admin' }
    vi.mocked(cmsPagesApi.revisions).mockResolvedValue([revision])
    vi.mocked(cmsPagesApi.rollback).mockResolvedValue(detail(1, { title: 'Restored' }))
    const store = useAdminCmsPageStore()

    await store.fetchRevisions(1)
    expect(store.revisions).toEqual([revision])

    const rolled = await store.rollbackPage(1, 7)
    expect(cmsPagesApi.rollback).toHaveBeenCalledWith(1, { revision_id: 7 })
    expect(rolled.success).toBe(true)

    vi.mocked(cmsPagesApi.rollback).mockRejectedValue(apiError('no such revision', undefined, 400))
    const failed = await store.rollbackPage(1, 99)
    expect(failed.success).toBe(false)
    expect(failed.error).toBe('no such revision')
    await flushAll()
  })
})
