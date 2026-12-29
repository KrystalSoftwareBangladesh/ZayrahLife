import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { blogApi } from '@/api/blog'
import type { BlogPageResponse, BlogPostListItem, BlogTagListItem } from '@/api/types'
import { useAdminBlogStore } from '@/stores/admin/blogStore'
import { useAdminBlogTagStore } from '@/stores/admin/blogTagStore'
import { apiError } from '../helpers'

vi.mock('@/api/blog', () => ({
  blogApi: {
    listPosts: vi.fn(),
    getPost: vi.fn(),
    createPost: vi.fn(),
    updatePost: vi.fn(),
    deletePost: vi.fn(),
    publishPost: vi.fn(),
    unpublishPost: vi.fn(),
    addPostCategories: vi.fn(),
    removePostCategory: vi.fn(),
    listTags: vi.fn(),
    createTag: vi.fn(),
    updateTag: vi.fn(),
    deleteTag: vi.fn(),
    fixTagName: vi.fn(),
    fixTagNames: vi.fn()
  }
}))

function page<T>(results: T[]): BlogPageResponse<T> {
  return {
    count: results.length,
    next: null,
    previous: null,
    total_pages: results.length > 0 ? 1 : 0,
    current_page: 1,
    results
  }
}

function postRow(overrides: Partial<BlogPostListItem> = {}): BlogPostListItem {
  return {
    id: 1,
    title: 'Hello',
    slug: 'hello',
    summary: '',
    card_summary: 'Hello',
    status: 'DRAFT',
    published_at: null,
    featured_image: null,
    featured_image_alt_text: '',
    categories: [],
    created_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

function tagRow(overrides: Partial<BlogTagListItem> = {}): BlogTagListItem {
  return {
    id: 5,
    name: 'Care',
    slug: 'care',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('admin blog store', () => {
  it('publishes, unpublishes and deletes with a refresh each time', async () => {
    const store = useAdminBlogStore()
    const list = vi.mocked(blogApi.listPosts).mockResolvedValue(page([postRow()]))
    vi.mocked(blogApi.publishPost).mockResolvedValue({} as never)
    vi.mocked(blogApi.unpublishPost).mockResolvedValue({} as never)
    vi.mocked(blogApi.deletePost).mockResolvedValue(undefined)

    await store.fetchPosts()
    expect(store.posts).toHaveLength(1)

    expect((await store.publishPost(1)).success).toBe(true)
    expect((await store.unpublishPost(1)).success).toBe(true)
    expect((await store.deletePost(1)).success).toBe(true)

    expect(blogApi.publishPost).toHaveBeenCalledWith(1)
    expect(blogApi.unpublishPost).toHaveBeenCalledWith(1)
    expect(blogApi.deletePost).toHaveBeenCalledWith(1)
    expect(list).toHaveBeenCalledTimes(4)
  })

  it('reports API failures instead of throwing', async () => {
    const store = useAdminBlogStore()
    vi.mocked(blogApi.listPosts).mockResolvedValue(page([]))
    vi.mocked(blogApi.publishPost).mockRejectedValue(apiError('not allowed'))

    await store.fetchPosts()
    const result = await store.publishPost(1)

    expect(result.success).toBe(false)
    expect(result.error).toBe('not allowed')
    expect(store.error).toBe('not allowed')
  })

  it('applies a category edit: adds first, then removes one by one', async () => {
    const store = useAdminBlogStore()
    vi.mocked(blogApi.listPosts).mockResolvedValue(page([postRow()]))
    const add = vi.mocked(blogApi.addPostCategories).mockResolvedValue({} as never)
    const remove = vi.mocked(blogApi.removePostCategory).mockResolvedValue({} as never)

    await store.fetchPosts()
    const result = await store.setPostCategories(1, [2, 3], [4])

    expect(result.success).toBe(true)
    expect(add).toHaveBeenCalledWith(1, { category_ids: [2, 3] })
    expect(remove).toHaveBeenCalledTimes(1)
    expect(remove).toHaveBeenCalledWith(1, 4)
  })

  it('skips the assign call when nothing was added', async () => {
    const store = useAdminBlogStore()
    vi.mocked(blogApi.listPosts).mockResolvedValue(page([postRow()]))
    const add = vi.mocked(blogApi.addPostCategories)
    vi.mocked(blogApi.removePostCategory).mockResolvedValue({} as never)

    await store.fetchPosts()
    await store.setPostCategories(1, [], [4])

    expect(add).not.toHaveBeenCalled()
    expect(blogApi.removePostCategory).toHaveBeenCalledWith(1, 4)
  })
})

describe('admin blog tag store', () => {
  it('creates, updates and deletes tags with a refetch each time', async () => {
    const store = useAdminBlogTagStore()
    const list = vi.mocked(blogApi.listTags).mockResolvedValue(page([tagRow()]))
    vi.mocked(blogApi.createTag).mockResolvedValue({} as never)
    vi.mocked(blogApi.updateTag).mockResolvedValue({} as never)
    vi.mocked(blogApi.deleteTag).mockResolvedValue(undefined)

    await store.fetchTags()
    expect(store.tags).toHaveLength(1)

    expect((await store.createTag({ name: 'New' })).success).toBe(true)
    expect((await store.updateTag(5, { name: 'Renamed' })).success).toBe(true)
    expect((await store.deleteTag(5)).success).toBe(true)

    expect(blogApi.createTag).toHaveBeenCalledWith({ name: 'New' })
    expect(blogApi.updateTag).toHaveBeenCalledWith(5, { name: 'Renamed' })
    expect(blogApi.deleteTag).toHaveBeenCalledWith(5)
    expect(list).toHaveBeenCalledTimes(4)
  })

  it('surfaces the rename of a name fix as a message', async () => {
    const store = useAdminBlogTagStore()
    vi.mocked(blogApi.listTags).mockResolvedValue(page([tagRow()]))
    vi.mocked(blogApi.fixTagName).mockResolvedValue({
      ...tagRow(),
      name: 'Skin Care'
    } as never)

    await store.fetchTags()
    const result = await store.fixTagName(5)

    expect(result.success).toBe(true)
    expect(store.message).toBe('Renamed "Skin Care" — the slug is unchanged.')
  })

  it('summarises a bulk name-fix run', async () => {
    const store = useAdminBlogTagStore()
    vi.mocked(blogApi.listTags).mockResolvedValue(page([]))
    vi.mocked(blogApi.fixTagNames).mockResolvedValue({
      fixed: [
        { id: 1, old_name: 'skin care', new_name: 'Skin Care' },
        { id: 2, old_name: 'hair care', new_name: 'Hair Care' }
      ],
      skipped: [{ id: 3, name: '!!!', reason: 'nothing usable' }],
      not_found: []
    })

    const result = await store.fixTagNames()

    expect(result.success).toBe(true)
    expect(store.message).toBe('2 names fixed, 1 skipped.')
  })
})
