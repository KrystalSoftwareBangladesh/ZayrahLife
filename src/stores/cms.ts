import { defineStore } from 'pinia'
import { ref } from 'vue'
import { cmsPublicApi } from '@/api/cms'
import type { CmsPublicNavNode, CmsPublicPage } from '@/api/types'

export type CmsPageState = 'idle' | 'loading' | 'ready' | 'missing' | 'error'

/**
 * Normalizes a route path to the backend's tree-path shape (`/about-us/`).
 * The storefront may hand over `/about-us` or `/about-us/`.
 */
export function normalizeCmsPath(path: string): string {
  const trimmed = path.replace(/\/+$/, '')
  if (!trimmed || trimmed === '/') return '/'
  return trimmed.startsWith('/') ? `${trimmed}/` : `/${trimmed}/`
}

/**
 * Storefront CMS state: one published page per path plus the header/footer
 * navigation trees. Everything degrades to "no CMS content" — the static
 * routes and static nav links stay the fallback.
 */
export const useCmsStore = defineStore('cms', () => {
  const pagesByPath = ref<Record<string, CmsPublicPage | null>>({})
  const pageStates = ref<Record<string, CmsPageState>>({})
  const navByKey = ref<Record<string, CmsPublicNavNode[]>>({})
  const navLoaded = ref<Record<string, boolean>>({})

  function pageState(path: string): CmsPageState {
    return pageStates.value[normalizeCmsPath(path)] ?? 'idle'
  }

  function page(path: string): CmsPublicPage | null {
    return pagesByPath.value[normalizeCmsPath(path)] ?? null
  }

  /**
   * Loads the published page for a route path. The lookup is by `path` first
   * (then by `slug` for a single-segment URL); a 404 is the normal "no CMS
   * page here" answer and lands in `missing`.
   */
  async function fetchPage(rawPath: string): Promise<void> {
    const path = normalizeCmsPath(rawPath)
    if (pageStates.value[path] === 'loading') return

    pageStates.value[path] = 'loading'
    try {
      let found = await cmsPublicApi.getPage({ path })
      if (!found) {
        const segments = path.split('/').filter(Boolean)
        if (segments.length === 1) found = await cmsPublicApi.getPage({ slug: segments[0] })
      }
      pagesByPath.value[path] = found
      pageStates.value[path] = found ? 'ready' : 'missing'
    } catch {
      pagesByPath.value[path] = null
      pageStates.value[path] = 'error'
    }
  }

  /** The menu tree for a key (`header`, `footer`, …); empty when the API has none. */
  function navigation(key: string): CmsPublicNavNode[] {
    return navByKey.value[key] ?? []
  }

  /**
   * Loads one menu once. A menu the backend does not know (404) and any
   * failure both mean "keep the current static links".
   */
  async function fetchNavigation(key: string): Promise<void> {
    if (navLoaded.value[key]) return
    try {
      navByKey.value[key] = await cmsPublicApi.getNavigation(key)
    } catch {
      navByKey.value[key] = []
    }
    navLoaded.value[key] = true
  }

  return {
    pagesByPath,
    pageStates,
    navByKey,
    pageState,
    page,
    fetchPage,
    navigation,
    fetchNavigation
  }
})
