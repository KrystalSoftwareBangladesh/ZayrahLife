import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import BlogListPage from '@/pages/blog/BlogListPage.vue'
import BlogPostPage from '@/pages/blog/BlogPostPage.vue'
import { getButton } from '../helpers'

/**
 * Component tests round 2 (issue #180): the storefront blog list and detail
 * pages. The blog store and the router are mocked; the specs pin the
 * list/detail loading, the error + empty states with their retry/clear
 * actions and the HTML→plain-text rendering policy on the detail page.
 */

const holder = vi.hoisted(() => ({
  store: null as unknown,
  route: null as unknown,
  push: vi.fn()
}))

vi.mock('@/stores/blog', () => ({
  useBlogStore: () => holder.store
}))

vi.mock('vue-router', () => ({
  useRoute: () => holder.route,
  useRouter: () => ({ push: holder.push }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

vi.mock('@/components/blog/BlogPostCard.vue', () => ({
  default: { name: 'BlogPostCard', props: ['post'], template: '<div class="post-card">{{ post.title }}</div>' }
}))

vi.mock('@/components/blog/BlogSidebar.vue', () => ({
  default: { name: 'BlogSidebar', template: '<aside class="blog-sidebar" />' }
}))

interface BlogStoreFake {
  posts: Array<Record<string, unknown>>
  loading: boolean
  error: string
  page: number
  totalPages: number
  categories: unknown[]
  tags: unknown[]
  recent: unknown[]
  mostViewed: unknown[]
  post: Record<string, unknown> | null
  postTags: unknown[]
  related: unknown[]
  notFound: boolean
  detailLoading: boolean
  detailError: string
  loadPosts: ReturnType<typeof vi.fn>
  loadSidebar: ReturnType<typeof vi.fn>
  loadPost: ReturnType<typeof vi.fn>
  loadRelated: ReturnType<typeof vi.fn>
  resetDetail: ReturnType<typeof vi.fn>
}

function freshStore(): BlogStoreFake {
  return reactive({
    posts: [],
    loading: false,
    error: '',
    page: 1,
    totalPages: 1,
    categories: [],
    tags: [],
    recent: [],
    mostViewed: [],
    post: null,
    postTags: [],
    related: [],
    notFound: false,
    detailLoading: false,
    detailError: '',
    loadPosts: vi.fn().mockResolvedValue(undefined),
    loadSidebar: vi.fn().mockResolvedValue(undefined),
    loadPost: vi.fn().mockResolvedValue(undefined),
    loadRelated: vi.fn().mockResolvedValue(undefined),
    resetDetail: vi.fn()
  })
}

function store(): BlogStoreFake {
  return holder.store as BlogStoreFake
}

function setRoute(route: { query?: Record<string, string>, params?: Record<string, string> }): void {
  holder.route = reactive({ query: {}, params: {}, fullPath: '/blog', ...route })
}

const postFixture = {
  id: 1,
  title: 'Linen, explained',
  slug: 'linen-explained',
  summary: 'All about linen.',
  content: '<p>Hello <b>world</b></p><p>Second block</p>',
  categories: [{ id: 1, name: 'Fabric', slug: 'fabric' }],
  created_by: 'The Editors',
  created_at: '2026-01-01T00:00:00Z',
  published_at: '2026-01-02T00:00:00Z',
  view_count: 3,
  featured_image: null,
  featured_image_alt_text: null,
  seo_title: '',
  seo_description: '',
  seo_noindex: false,
  seo_nofollow: false
}

function mountList(): VueWrapper {
  return mount(BlogListPage)
}

function mountDetail(): VueWrapper {
  return mount(BlogPostPage)
}

describe('BlogListPage', () => {
  beforeEach(() => {
    holder.store = freshStore()
    holder.push.mockClear()
    setRoute({ query: {} })
  })

  it('loads the posts and the sidebar with the query from the URL', async () => {
    setRoute({ query: { category: 'shirts', page: '2' } })
    store().posts = [{ id: 1, title: 'Post One' }]
    store().page = 2
    store().totalPages = 3

    const wrapper = mountList()
    await flushPromises()

    expect(store().loadSidebar).toHaveBeenCalledTimes(1)
    expect(store().loadPosts).toHaveBeenCalledWith({
      categorySlug: 'shirts',
      tagSlug: null,
      page: 2
    })
    expect(wrapper.find('.post-card').text()).toBe('Post One')
    expect(wrapper.text()).toContain('category: shirts')
    expect(wrapper.text()).toContain('Page 2 of 3')
  })

  it('shows the error state with a retry when the load fails', async () => {
    store().error = 'The blog is unavailable.'
    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('The blog is unavailable.')

    // The retry re-runs the same query load.
    store().error = ''
    await getButton(wrapper, 'Try Again').trigger('click')
    expect(store().loadPosts).toHaveBeenCalledTimes(2)
  })

  it('shows a filter-aware empty state that can clear the filter', async () => {
    setRoute({ query: { category: 'shirts' } })
    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.text()).toContain('No posts match this filter.')
    await getButton(wrapper, 'Clear Filter').trigger('click')
    expect(holder.push).toHaveBeenCalledWith({ name: 'blog' })
  })

  it('shows a plain empty state without a filter', async () => {
    const wrapper = mountList()
    await flushPromises()

    expect(wrapper.text()).toContain('No posts published yet.')
    expect(wrapper.text()).not.toContain('Clear Filter')
  })

  it('pages the list and keeps the query when flipping pages', async () => {
    setRoute({ query: { category: 'shirts' } })
    store().posts = [{ id: 1, title: 'Post One' }]
    store().totalPages = 3
    const wrapper = mountList()
    await flushPromises()

    await getButton(wrapper, 'Next').trigger('click')
    expect(holder.push).toHaveBeenCalledWith({ name: 'blog', query: { category: 'shirts', page: '2' } })
    expect(getButton(wrapper, 'Previous').attributes('disabled')).toBeDefined()
  })
})

describe('BlogPostPage', () => {
  beforeEach(() => {
    holder.store = freshStore()
    holder.push.mockClear()
    setRoute({ params: { slug: 'linen-explained' } })
  })

  it('loads the post by slug and renders its HTML body as plain text', async () => {
    store().post = postFixture
    const wrapper = mountDetail()
    await flushPromises()

    expect(store().loadPost).toHaveBeenCalledWith('linen-explained')
    expect(store().loadRelated).toHaveBeenCalledTimes(1)
    expect(wrapper.find('h1').text()).toBe('Linen, explained')
    expect(wrapper.text()).toContain('By The Editors')

    // The staff HTML is never rendered as markup: no elements, just text.
    const body = wrapper.get('.blog-content')
    expect(body.find('b').exists()).toBe(false)
    expect(body.find('p').exists()).toBe(false)
    expect(body.text()).toContain('Hello world')
    expect(body.text()).toContain('Second block')
  })

  it('reloads when the slug in the URL changes', async () => {
    store().post = postFixture
    const wrapper = mountDetail()
    await flushPromises()

    ;(holder.route as { params: Record<string, string> }).params = { slug: 'other-post' }
    await flushPromises()

    expect(store().loadPost).toHaveBeenCalledWith('other-post')
    expect(wrapper.find('h1').exists()).toBe(true)
  })

  it('shows the not-found state for a missing slug', async () => {
    store().notFound = true
    const wrapper = mountDetail()
    await flushPromises()

    expect(wrapper.text()).toContain('Post Not Found')
    expect(wrapper.text()).toContain('This blog post does not exist or is not published.')
  })

  it('shows the error state with a retry when the detail load fails', async () => {
    store().detailError = 'Could not load the post.'
    const wrapper = mountDetail()
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('Could not load the post.')
    await getButton(wrapper, 'Try Again').trigger('click')
    expect(store().loadPost).toHaveBeenCalledTimes(2)
    expect(store().loadPost).toHaveBeenLastCalledWith('linen-explained')
  })

  it('shows the loading state while the detail loads', async () => {
    store().detailLoading = true
    const wrapper = mountDetail()
    await flushPromises()
    expect(wrapper.text()).toContain('Loading post…')
  })
})
