import type { Router, RouteLocationNormalized, NavigationGuardNext } from 'vue-router'
import { useAdminAuthStore } from '@/stores/admin/adminAuth'

const adminRoutes = [
  {
    path: '/admin/login',
    name: 'admin-login',
    component: () => import('@/admin/pages/AdminLoginPage.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/admin',
    component: () => import('@/components/admin/AdminLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/admin/dashboard'
      },
      {
        path: 'dashboard',
        name: 'admin-dashboard',
        component: () => import('@/admin/pages/AdminDashboardPage.vue')
      },
      {
        path: 'customers',
        name: 'admin-customers',
        component: () => import('@/admin/pages/AdminCustomersPage.vue')
      },
      {
        path: 'customers/:id',
        name: 'admin-customer-detail',
        component: () => import('@/admin/pages/AdminCustomerDetailPage.vue')
      },
      {
        path: 'products',
        name: 'admin-products',
        component: () => import('@/admin/pages/AdminProductsPage.vue')
      },
      {
        path: 'categories',
        name: 'admin-categories',
        component: () => import('@/admin/pages/AdminCategoriesPage.vue')
      },
      {
        path: 'products/:id',
        name: 'admin-product-detail',
        component: () => import('@/admin/pages/AdminProductDetailPage.vue')
      },
      {
        path: 'orders',
        name: 'admin-orders',
        component: () => import('@/admin/pages/AdminOrdersPage.vue')
      },
      {
        path: 'order-management',
        name: 'admin-order-management',
        component: () => import('@/admin/pages/AdminOrderManagementPage.vue')
      },
      {
        path: 'orders/:id',
        name: 'admin-order-detail',
        component: () => import('@/admin/pages/AdminOrderDetailPage.vue')
      },
      {
        path: 'accounts',
        name: 'admin-accounts',
        component: () => import('@/admin/pages/AdminAccountsPage.vue')
      },
      {
        path: 'suppliers',
        name: 'admin-suppliers',
        component: () => import('@/admin/pages/AdminSuppliersPage.vue')
      },
      {
        path: 'purchases',
        name: 'admin-purchases',
        component: () => import('@/admin/pages/AdminPurchasesPage.vue')
      },
      // ── Inventory intelligence (issue #187) — ONE cluster ──────
      {
        path: 'inventory',
        name: 'admin-inventory',
        component: () => import('@/admin/pages/AdminInventoryIntelligencePage.vue')
      },
      // ── End inventory intelligence cluster ────────────────────
      {
        path: 'reports',
        name: 'admin-reports',
        component: () => import('@/admin/pages/AdminReportsPage.vue')
      },
      {
        path: 'reviews',
        name: 'admin-reviews',
        component: () => import('@/admin/pages/AdminReviewsPage.vue')
      },
      {
        path: 'product-questions',
        name: 'admin-product-questions',
        component: () => import('@/admin/pages/AdminProductQuestionsPage.vue')
      },
      {
        path: 'campaigns',
        name: 'admin-campaigns',
        component: () => import('@/admin/pages/AdminCampaignsPage.vue')
      },
      // ── Blog routes (issue #106) — one delimited cluster ──
      // BEGIN blog-account admin routes
      {
        path: 'blog',
        name: 'admin-blog',
        component: () => import('@/admin/pages/AdminBlogPage.vue')
      },
      {
        path: 'blog/tags',
        name: 'admin-blog-tags',
        component: () => import('@/admin/pages/AdminBlogTagsPage.vue')
      },
      // END blog-account admin routes
      {
        path: 'tasks',
        name: 'admin-tasks',
        component: () => import('@/admin/pages/AdminTasksPage.vue')
      },
      // ── Admin platform (issues #116/#118/#120) — ONE cluster ─────
      {
        path: 'attributes',
        name: 'admin-attributes',
        component: () => import('@/admin/pages/AdminAttributesPage.vue')
      },
      {
        path: 'analytics',
        name: 'admin-analytics',
        component: () => import('@/admin/pages/AdminAnalyticsPage.vue')
      },
      {
        path: 'request-logs',
        name: 'admin-request-logs',
        component: () => import('@/admin/pages/AdminRequestLogsPage.vue')
      },
      // ── End admin platform cluster ────────────────────────────────

      // ── Email marketing admin routes (issue#109) ─────────────────
      {
        path: 'email/templates',
        name: 'admin-email-templates',
        component: () => import('@/admin/pages/AdminEmailTemplatesPage.vue')
      },
      {
        path: 'email/campaigns',
        name: 'admin-email-campaigns',
        component: () => import('@/admin/pages/AdminEmailCampaignsPage.vue')
      },
      // ── End email marketing admin routes (issue#109) ─────────────

      // ── SMS marketing admin routes (issue#111) ──────────────────
      {
        path: 'sms/templates',
        name: 'admin-sms-templates',
        component: () => import('@/admin/pages/AdminSmsTemplatesPage.vue')
      },
      {
        path: 'sms/campaigns',
        name: 'admin-sms-campaigns',
        component: () => import('@/admin/pages/AdminSmsCampaignsPage.vue')
      },
      // ── End SMS marketing admin routes (issue#111) ───────────────

      // ── Marketing data admin routes (issue#113) ─────────────────
      {
        path: 'email/contacts',
        name: 'admin-email-contacts',
        component: () => import('@/admin/pages/AdminEmailContactsPage.vue')
      },
      {
        path: 'email/logs',
        name: 'admin-email-logs',
        component: () => import('@/admin/pages/AdminEmailLogsPage.vue')
      },
      {
        path: 'sms/contacts',
        name: 'admin-sms-contacts',
        component: () => import('@/admin/pages/AdminSmsContactsPage.vue')
      },
      {
        path: 'sms/logs',
        name: 'admin-sms-logs',
        component: () => import('@/admin/pages/AdminSmsLogsPage.vue')
      },
      // ── End marketing data admin routes (issue#113) ─────────────

      // ── Company settings & order notifications routes (issue#114) ─
      {
        path: 'settings',
        name: 'admin-settings',
        component: () => import('@/admin/pages/AdminSettingsPage.vue')
      },
      {
        path: 'notifications',
        name: 'admin-notifications',
        component: () => import('@/admin/pages/AdminNotificationsPage.vue')
      },
      // ── End company settings & order notifications routes (issue#114) ─
      // ── Content security admin routes (issue#135) — ONE cluster ──
      {
        path: 'content-security',
        name: 'admin-content-security',
        component: () => import('@/admin/pages/AdminContentSecurityPage.vue')
      },
      // ── End content security admin routes (issue#135) ────────────
      // ── CMS admin (issues #112, #115) ────────────────────────
      {
        path: 'cms',
        redirect: '/admin/cms/pages'
      },
      {
        path: 'cms/pages',
        name: 'admin-cms-pages',
        component: () => import('@/admin/pages/AdminCmsPagesPage.vue')
      },
      {
        path: 'cms/media',
        name: 'admin-cms-media',
        component: () => import('@/admin/pages/AdminCmsMediaPage.vue')
      },
      {
        path: 'cms/navigation',
        name: 'admin-cms-navigation',
        component: () => import('@/admin/pages/AdminCmsNavigationPage.vue')
      },
      {
        path: 'cms/redirects',
        name: 'admin-cms-redirects',
        component: () => import('@/admin/pages/AdminCmsRedirectsPage.vue')
      },
      // ── End CMS admin (issues #112, #115) ────────────────────

      // ── Price watch (issues #131, #133) — ONE cluster ─────────
      {
        path: 'price-watch',
        name: 'admin-price-watch',
        component: () => import('@/admin/pages/AdminPriceWatchPage.vue')
      },
      // ── End price watch cluster ───────────────────────────────

      // ── Shipping admin (issue #153) — ONE cluster ─────────────
      {
        path: 'shipping',
        name: 'admin-shipping',
        component: () => import('@/admin/pages/AdminShippingPage.vue')
      },
      // ── End shipping admin cluster ────────────────────────────
      // ── Users & roles admin (issue #150) — ONE cluster ─────────
      {
        path: 'users',
        name: 'admin-users',
        component: () => import('@/admin/pages/AdminUsersPage.vue')
      },
      {
        path: 'roles',
        name: 'admin-roles',
        component: () => import('@/admin/pages/AdminRolesPage.vue')
      },
      // ── End users & roles cluster ─────────────────────────────
      // ── Banners & admin governance (issues #174, #176) — ONE cluster ──
      {
        path: 'banners',
        name: 'admin-banners',
        component: () => import('@/admin/pages/AdminBannersPage.vue')
      },
      {
        path: 'cms/audit',
        name: 'admin-cms-audit',
        component: () => import('@/admin/pages/AdminCmsAuditPage.vue')
      },
      {
        path: 'image-health',
        name: 'admin-image-health',
        component: () => import('@/admin/pages/AdminImageHealthPage.vue')
      }
      // ── End banners & admin governance cluster ──────────────────────
    ]
  }
]

export function setupAdminGuard(router: Router) {
  router.beforeEach((to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext) => {
    if (to.path.startsWith('/admin')) {
      const adminAuth = useAdminAuthStore()

      if (to.path === '/admin/login' && adminAuth.isAuthenticated) {
        next({ name: 'admin-dashboard' })
        return
      }

      if (to.path !== '/admin/login' && !adminAuth.isAuthenticated) {
        // Unauthenticated: remember the intended page so the login can
        // return there (issue #188/#189; AdminLoginPage reads `redirect`).
        next({ name: 'admin-login', query: { redirect: to.fullPath } })
        return
      }

      next()
      return
    }

    next()
  })
}

export default adminRoutes
