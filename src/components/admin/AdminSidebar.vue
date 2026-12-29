<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()

interface MenuItem {
  name: string
  path: string
  icon: string
  badge?: string
}

/**
 * Admin navigation with grouping and collapse state (issue #188/#189).
 *
 * `menuItems` stays ONE flat list of `{ name, path, icon, badge? }` entries
 * so anything appended to it keeps rendering — the grouping below only
 * *assigns* entries to collapsible sections by path prefix; entries no
 * group claims fall into a plain trailing section without a header. Both
 * the per-group collapse and the icon-only sidebar collapse persist in
 * `localStorage` under `zayrah.admin.sidebar.v1`.
 */
const menuItems: MenuItem[] = [
  { name: 'Dashboard', path: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'Billing / POS', path: '/admin/orders', icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
  { name: 'Order Management', path: '/admin/order-management', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h2m10-11V7a2 2 0 00-2-2h-2m4 4h-4m0 0V5m0 4h-4m4 4h-4m-4 0H9m0 0H5' },
  { name: 'Customers', path: '/admin/customers', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
  { name: 'Products', path: '/admin/products', icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4' },
  { name: 'Categories', path: '/admin/categories', icon: 'M7 7h10M7 12h7m-7 5h10M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z' },
  // ── Admin platform nav (issues #116/#118/#120) — ONE cluster ────
  { name: 'Attributes', path: '/admin/attributes', icon: 'M7 7h10M7 12h10M7 17h6M4 4h16v16H4z' },
  { name: 'Analytics', path: '/admin/analytics', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { name: 'System Tools', path: '/admin/request-logs', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.142a2 2 0 011.789 1.106l.812 1.624a2 2 0 001.789 1.106H19a2 2 0 012 2v11a2 2 0 01-2 2z' },
  // ── End admin platform nav cluster ──────────────────────────────
  { name: 'Suppliers', path: '/admin/suppliers', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
  { name: 'Purchases', path: '/admin/purchases', icon: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z' },
  // ── Inventory intelligence nav (issue #187) — ONE cluster ─────
  { name: 'Inventory Intelligence', path: '/admin/inventory', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  // ── End inventory intelligence nav cluster ────────────────────
  { name: 'Accounts', path: '/admin/accounts', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { name: 'Tasks', path: '/admin/tasks', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4', badge: 'Demo' },
  { name: 'Reports', path: '/admin/reports', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { name: 'Reviews', path: '/admin/reviews', icon: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z' },
  { name: 'Product Questions', path: '/admin/product-questions', icon: 'M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
  { name: 'Campaigns', path: '/admin/campaigns', icon: 'M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z' },
  // ── Email marketing nav (issue#109) ────────────────────────────
  { name: 'Email Templates', path: '/admin/email/templates', icon: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
  { name: 'Email Campaigns', path: '/admin/email/campaigns', icon: 'M11 19a8 8 0 100-16 8 8 0 000 16zm1-8v6m-3-3h6' },
  // ── End email marketing nav (issue#109) ────────────────────────

  // ── SMS marketing nav (issue#111) ──────────────────────────────
  { name: 'SMS Templates', path: '/admin/sms/templates', icon: 'M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8-1.38 0-2.67-.32-3.83-.89L3 21l1.32-4.16C3.5 15.5 3 13.82 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
  { name: 'SMS Campaigns', path: '/admin/sms/campaigns', icon: 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8' },
  // ── End SMS marketing nav (issue#111) ──────────────────────────

  // ── Marketing data nav (issue#113) ─────────────────────────────
  { name: 'Email Contacts', path: '/admin/email/contacts', icon: 'M17 20h5v-1a4 4 0 00-5.9-3.5M17 20H7m10 0v-1c0-.7-.1-1.4-.3-2M7 20H2v-1a4 4 0 015.9-3.5M7 20v-1c0-.7.1-1.4.3-2m0 0a5 5 0 119.4 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { name: 'Email Logs', path: '/admin/email/logs', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.6a2 2 0 011.4.6l3.4 3.4a2 2 0 01.6 1.4V19a2 2 0 01-2 2z' },
  { name: 'SMS Contacts', path: '/admin/sms/contacts', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
  { name: 'SMS Logs', path: '/admin/sms/logs', icon: 'M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8-1.38 0-2.67-.32-3.83-.89L3 21l1.32-4.16C3.5 15.5 3 13.82 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
  // ── End marketing data nav (issue#113) ─────────────────────────

  // ── Company settings & order notifications nav (issue#114) ────
  { name: 'Order Notifications', path: '/admin/notifications', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
  { name: 'Settings', path: '/admin/settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z' },
  // ── End company settings & order notifications nav (issue#114) ─
  // ── Content security nav (issue#135) — ONE cluster ───────────
  { name: 'Content Security', path: '/admin/content-security', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
  // ── End content security nav (issue#135) ─────────────────────
  // ── CMS admin nav (issues #112, #115) ──────────────────────────
  { name: 'CMS Pages', path: '/admin/cms/pages', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.6a2 2 0 011.4.6l3.4 3.4a2 2 0 01.6 1.4V19a2 2 0 01-2 2z' },
  { name: 'CMS Media', path: '/admin/cms/media', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { name: 'CMS Navigation', path: '/admin/cms/navigation', icon: 'M4 6h16M4 12h16M4 18h7' },
  { name: 'CMS Redirects', path: '/admin/cms/redirects', icon: 'M13 7l5 5m0 0l-5 5m5-5H6m0 0l5-5m-5 5l5 5' },
  // ── End CMS admin nav (issues #112, #115) ──────────────────────
  // BEGIN blog-account nav (issue #106)
  { name: 'Blog', path: '/admin/blog', icon: 'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z' },
  { name: 'Blog Tags', path: '/admin/blog/tags', icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z' },
  // END blog-account nav
  // ── Price watch nav (issues #131, #133) — ONE cluster ─────────
  { name: 'Price Watch', path: '/admin/price-watch', icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z' },
  // ── End price watch nav cluster ───────────────────────────────
  // ── Shipping admin nav (issue #153) — ONE cluster ─────────────
  { name: 'Shipping', path: '/admin/shipping', icon: 'M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0' },
  // ── End shipping admin nav cluster ────────────────────────────
  // ── Users & roles nav (issue #150) — ONE cluster ──────────────
  { name: 'Users', path: '/admin/users', icon: 'M17 20h5v-1a4 4 0 00-5.9-3.5M17 20H7m10 0v-1c0-.7-.1-1.4-.3-2M7 20H2v-1a4 4 0 015.9-3.5M7 20v-1c0-.7.1-1.4.3-2m0 0a5 5 0 119.4 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { name: 'Roles', path: '/admin/roles', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
  // ── End users & roles nav cluster ─────────────────────────────
  // ── Banners & admin governance nav (issues #174, #176) — ONE cluster ──
  { name: 'Banners', path: '/admin/banners', icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
  { name: 'CMS Audit', path: '/admin/cms/audit', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  { name: 'Image Health', path: '/admin/image-health', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
  // ── End banners & admin governance nav cluster ──────────────────────
]

/**
 * The collapsible sections, matched against `menuItems` paths by exact
 * path or path family (`/admin/email` claims `/admin/email/...`). Items
 * no group claims render in a plain trailing section (sibling-added
 * entries keep showing up there).
 */
const menuGroups: Array<{ key: string; label: string; paths: string[] }> = [
  { key: 'overview', label: 'Overview', paths: ['/admin/dashboard'] },
  { key: 'sales', label: 'Sales & Customers', paths: ['/admin/orders', '/admin/order-management', '/admin/customers'] },
  { key: 'catalog', label: 'Catalog', paths: ['/admin/products', '/admin/categories', '/admin/attributes', '/admin/product-questions', '/admin/reviews'] },
  { key: 'stock', label: 'Stock & Supply', paths: ['/admin/inventory', '/admin/suppliers', '/admin/purchases', '/admin/price-watch'] },
  { key: 'marketing', label: 'Marketing', paths: ['/admin/campaigns', '/admin/email', '/admin/sms'] },
  { key: 'content', label: 'Content', paths: ['/admin/cms', '/admin/blog', '/admin/content-security'] },
  { key: 'insights', label: 'Insights', paths: ['/admin/reports', '/admin/analytics'] },
  { key: 'operations', label: 'Operations', paths: ['/admin/accounts', '/admin/tasks', '/admin/shipping', '/admin/notifications'] },
  { key: 'system', label: 'System', paths: ['/admin/settings', '/admin/request-logs', '/admin/users', '/admin/roles'] }
]

function claimsPath(family: string, path: string): boolean {
  return path === family || path.startsWith(`${family}/`)
}

const groupedMenu = computed<Array<{ key: string; label: string; items: MenuItem[]; headerless: boolean }>>(() => {
  const taken = new Set<string>()
  const groups = menuGroups.map(group => ({
    key: group.key,
    label: group.label,
    headerless: false,
    items: menuItems.filter(item => {
      const claimed = group.paths.some(family => claimsPath(family, item.path))
      if (claimed) taken.add(item.path)
      return claimed
    })
  }))
  const ungrouped = menuItems.filter(item => !taken.has(item.path))
  if (ungrouped.length > 0) {
    groups.push({ key: 'other', label: '', headerless: true, items: ungrouped })
  }
  return groups.filter(group => group.items.length > 0)
})

// ── Persisted collapse state (issue #188/#189) ───────────────────

interface SidebarState {
  collapsed: boolean
  collapsedGroups: Record<string, boolean>
}

const STORAGE_KEY = 'zayrah.admin.sidebar.v1'

function loadSidebarState(): SidebarState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SidebarState>
      return {
        collapsed: parsed.collapsed === true,
        collapsedGroups: parsed.collapsedGroups && typeof parsed.collapsedGroups === 'object'
          ? parsed.collapsedGroups
          : {}
      }
    }
  } catch {
    // Broken or unavailable storage falls back to the defaults below.
  }
  return { collapsed: false, collapsedGroups: {} }
}

const savedState = loadSidebarState()
const sidebarCollapsed = ref(savedState.collapsed)
const collapsedGroups = ref<Record<string, boolean>>(savedState.collapsedGroups)

watch([sidebarCollapsed, collapsedGroups], () => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ collapsed: sidebarCollapsed.value, collapsedGroups: collapsedGroups.value })
    )
  } catch {
    // Persisting is best-effort; the sidebar still works without it.
  }
}, { deep: true })

function isGroupCollapsed(key: string): boolean {
  return collapsedGroups.value[key] === true
}

function toggleGroup(key: string): void {
  collapsedGroups.value = { ...collapsedGroups.value, [key]: !isGroupCollapsed(key) }
}

function toggleSidebar(): void {
  sidebarCollapsed.value = !sidebarCollapsed.value
}

const isActive = (path: string) => {
  if (path === '/admin/dashboard') {
    return route.path === path
  }
  return route.path.startsWith(path)
}
</script>

<template>
  <aside
    class="bg-gray-900 text-white flex flex-col transition-all duration-200"
    :class="sidebarCollapsed ? 'w-20' : 'w-64'"
  >
    <div class="p-4 border-b border-gray-800 flex items-center gap-2">
      <RouterLink to="/admin/dashboard" class="flex items-center gap-3 min-w-0">
        <img src="/logo.png" alt="ZayrahLife" width="500" height="500" loading="eager" decoding="async" class="h-10 w-auto brightness-200" />
        <div v-if="!sidebarCollapsed" class="min-w-0">
          <div class="font-bold text-lg truncate">ZayrahLife</div>
          <div class="text-xs text-gray-400">Admin Panel</div>
        </div>
      </RouterLink>
      <button
        type="button"
        class="ml-auto shrink-0 p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        :title="sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        @click="toggleSidebar"
      >
        <svg
          class="w-4 h-4 transition-transform"
          :class="sidebarCollapsed ? 'rotate-180' : ''"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
        </svg>
      </button>
    </div>

    <nav class="flex-1 py-4 overflow-y-auto">
      <div v-for="group in groupedMenu" :key="group.key">
        <button
          v-if="!group.headerless && !sidebarCollapsed"
          type="button"
          class="w-full flex items-center gap-2 px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500 hover:text-gray-300 transition-colors"
          @click="toggleGroup(group.key)"
        >
          <svg
            class="w-3 h-3 transition-transform"
            :class="isGroupCollapsed(group.key) ? '-rotate-90' : ''"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
          {{ group.label }}
        </button>
        <ul v-show="sidebarCollapsed || !isGroupCollapsed(group.key)" class="space-y-1">
          <li v-for="item in group.items" :key="item.path">
            <RouterLink
              :to="item.path"
              :title="item.name"
              class="flex items-center gap-3 px-4 py-3 text-sm transition-colors"
              :class="isActive(item.path)
                ? 'bg-primary-700 text-white border-r-4 border-gold-500'
                : 'text-gray-300 hover:bg-gray-800 hover:text-white'"
            >
              <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" :d="item.icon" />
              </svg>
              <template v-if="!sidebarCollapsed">
                {{ item.name }}
                <span
                  v-if="item.badge"
                  class="ml-auto rounded-full bg-gold-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-300"
                >
                  {{ item.badge }}
                </span>
              </template>
            </RouterLink>
          </li>
        </ul>
      </div>
    </nav>

    <div class="p-4 border-t border-gray-800">
      <RouterLink
        to="/"
        class="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        <span v-if="!sidebarCollapsed">Back to Website</span>
      </RouterLink>
    </div>
  </aside>
</template>
