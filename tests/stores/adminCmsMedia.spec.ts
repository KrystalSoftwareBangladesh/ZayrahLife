import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { cmsMediaApi, cmsNavigationApi } from '@/api/cms'
import type { CmsMediaConfig, CmsNavigationMenuDetail } from '@/api/types'
import {
  formatFileSize,
  normalizeExtensions,
  useAdminCmsMediaStore,
  validateUpload
} from '@/stores/admin/cmsMediaStore'
import { siblingGroups, useAdminCmsNavigationStore } from '@/stores/admin/cmsNavigationStore'
import { apiError } from '../helpers'

vi.mock('@/api/cms', () => ({
  cmsMediaApi: {
    listImages: vi.fn(),
    getImage: vi.fn(),
    createImage: vi.fn(),
    updateImage: vi.fn(),
    removeImage: vi.fn(),
    listDocuments: vi.fn(),
    getDocument: vi.fn(),
    createDocument: vi.fn(),
    updateDocument: vi.fn(),
    removeDocument: vi.fn(),
    getMediaConfig: vi.fn(),
    updateMediaConfig: vi.fn()
  },
  cmsNavigationApi: {
    listMenus: vi.fn(),
    getMenu: vi.fn(),
    createMenu: vi.fn(),
    updateMenu: vi.fn(),
    removeMenu: vi.fn(),
    createItem: vi.fn(),
    getItem: vi.fn(),
    updateItem: vi.fn(),
    removeItem: vi.fn(),
    reorderItems: vi.fn()
  },
  cmsApi: { listPages: vi.fn() }
}))

const config: CmsMediaConfig = {
  max_image_upload_size: 1024 * 1024,
  max_image_pixels: 40000000,
  allowed_image_extensions: ['jpg', 'png'],
  max_document_upload_size: 512 * 1024,
  allowed_document_extensions: 'pdf, docx',
  updated_at: '2026-01-01T00:00:00Z'
}

function fileOf(name: string, size: number): File {
  const file = new File(['x'], name)
  Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('cms media store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(cmsMediaApi.listImages).mockReset().mockResolvedValue({ count: 0, next: null, previous: null, results: [] })
  })

  it('formats sizes and normalizes the free-form extension lists', () => {
    expect(formatFileSize(null)).toBe('—')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(normalizeExtensions(['.JPG', 'png'])).toEqual(['jpg', 'png'])
    expect(normalizeExtensions('pdf, docx')).toEqual(['pdf', 'docx'])
  })

  it('gives readable size and format errors before uploading', () => {
    expect(validateUpload(fileOf('big.jpg', 2 * 1024 * 1024), 'image', config)).toMatch(/too large/)
    expect(validateUpload(fileOf('a.gif', 10), 'image', config)).toMatch(/not allowed/)
    expect(validateUpload(fileOf('a.pdf', 10), 'document', config)).toBeNull()
    expect(validateUpload(fileOf('a.docx', 10), 'document', config)).toBeNull()
    expect(validateUpload(fileOf('a.zip', 10), 'document', config)).toMatch(/not allowed/)
  })

  it('surfaces dependency errors from deletes and refreshes on success', async () => {
    vi.mocked(cmsMediaApi.removeImage).mockRejectedValue(
      apiError('This image is used by 2 pages', { detail: 'This image is used by 2 pages' }, 400)
    )
    const store = useAdminCmsMediaStore()

    const failed = await store.removeImage(5)
    expect(failed.success).toBe(false)
    expect(failed.error).toBe('This image is used by 2 pages')

    vi.mocked(cmsMediaApi.removeImage).mockResolvedValue(undefined as never)
    const done = await store.removeImage(5)
    expect(done.success).toBe(true)
    expect(cmsMediaApi.listImages).toHaveBeenCalled()
  })
})

function menuItem(
  id: number,
  parent: number | null,
  sortOrder: number,
  label = `Item ${id}`
): CmsNavigationMenuDetail['items'][number] {
  return {
    id,
    menu: 1,
    parent,
    label,
    link_type: 'PAGE',
    page: 1,
    external_url: '',
    is_visible: true,
    open_in_new_tab: false,
    sort_order: sortOrder
  }
}

describe('cms navigation store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('groups the flat item rows per parent in sort order', () => {
    const groups = siblingGroups([menuItem(3, null, 1), menuItem(1, null, 0), menuItem(2, 1, 0)])
    expect(groups.get('root')?.map(item => item.id)).toEqual([1, 3])
    expect(groups.get('1')?.map(item => item.id)).toEqual([2])
  })

  it('reorders one sibling group and refreshes the menu detail', async () => {
    vi.mocked(cmsNavigationApi.getMenu).mockResolvedValue({
      id: 1,
      name: 'Header',
      key: 'header',
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      items: []
    })
    vi.mocked(cmsNavigationApi.reorderItems).mockResolvedValue([])
    const store = useAdminCmsNavigationStore()

    const result = await store.reorderItems(1, { parent: null, order: [2, 1] })

    expect(result.success).toBe(true)
    expect(cmsNavigationApi.reorderItems).toHaveBeenCalledWith(1, { parent: null, order: [2, 1] })
    expect(cmsNavigationApi.getMenu).toHaveBeenCalledWith(1)
  })
})
