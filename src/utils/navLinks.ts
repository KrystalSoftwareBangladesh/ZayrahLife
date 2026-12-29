import type { CmsPublicNavNode } from '@/api/types'

/**
 * Shell navigation policy (issue #130): whatever CMS menu is configured, the
 * storefront must stay discoverable — the blog (`/blog`) and the wishlist
 * (`/wishlist`) are always reachable from the public shell. When the CMS menu
 * already links into those areas its entries win; otherwise the shell appends
 * its own.
 */
const SHELL_LINKS: Array<{ label: string; url: string }> = [
  { label: 'Blog', url: '/blog' },
  { label: 'Wishlist', url: '/wishlist' }
]

function coversPath(nodes: CmsPublicNavNode[], path: string): boolean {
  return nodes.some(node => {
    const url = (node.url ?? '').split(/[?#]/)[0].replace(/\/+$/, '')
    return url === path || url.startsWith(`${path}/`) || coversPath(node.children ?? [], path)
  })
}

/** Appends the shell's Blog/Wishlist nodes to a CMS menu when it lacks them. */
export function withShellLinks(nodes: CmsPublicNavNode[]): CmsPublicNavNode[] {
  const missing = SHELL_LINKS.filter(link => !coversPath(nodes, link.url))
  if (missing.length === 0) return nodes

  return [
    ...nodes,
    ...missing.map((link, index) => ({
      id: -(index + 1),
      label: link.label,
      slug: null,
      url: link.url,
      open_in_new_tab: false,
      children: [] as CmsPublicNavNode[]
    }))
  ]
}
