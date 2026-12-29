import { createRouter, createWebHistory } from 'vue-router'
import adminRoutes, { setupAdminGuard } from '@/admin/router'
import { useAuthStore } from '@/stores/auth'

const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/pages/HomePage.vue')
  },
  {
    path: '/products',
    name: 'products',
    component: () => import('@/pages/ProductsPage.vue')
  },
  {
    path: '/products/:id',
    name: 'product-detail',
    component: () => import('@/pages/ProductDetailPage.vue')
  },
  {
    path: '/campaign/:slug',
    name: 'campaign',
    component: () => import('@/pages/CampaignPage.vue')
  },
  {
    path: '/cart',
    name: 'cart',
    component: () => import('@/pages/CartPage.vue')
  },
  {
    path: '/checkout',
    name: 'checkout',
    component: () => import('@/pages/CheckoutPage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/invoice/:orderId',
    name: 'invoice',
    component: () => import('@/pages/InvoicePage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/LoginPage.vue')
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/pages/RegisterPage.vue')
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('@/pages/ForgotPasswordPage.vue')
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('@/pages/ResetPasswordPage.vue')
  },
  {
    path: '/orders',
    name: 'orders',
    component: () => import('@/pages/OrdersPage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/orders/:id',
    name: 'order-detail',
    component: () => import('@/pages/OrderDetailPage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/track-order',
    name: 'track-order',
    component: () => import('@/pages/TrackOrderPage.vue')
  },
  // ── Blog & account routes (issues #105/#107) — one delimited cluster ──
  // BEGIN blog-account routes
  {
    path: '/blog',
    name: 'blog',
    component: () => import('@/pages/blog/BlogListPage.vue')
  },
  {
    path: '/blog/:slug',
    name: 'blog-post',
    component: () => import('@/pages/blog/BlogPostPage.vue')
  },
  {
    path: '/wishlist',
    name: 'wishlist',
    component: () => import('@/pages/WishlistPage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/verify-email',
    name: 'verify-email',
    component: () => import('@/pages/VerifyEmailPage.vue')
  },
  // END blog-account routes
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@/pages/ProfilePage.vue'),
    meta: { requiresAuth: true }
  },

  // ── Marketing data routes (issue#113) ─────────────────────────
  {
    // The campaign email's unsubscribe link; works signed-out.
    path: '/unsubscribe',
    name: 'unsubscribe',
    component: () => import('@/pages/UnsubscribePage.vue')
  },
  // ── End marketing data routes (issue#113) ─────────────────────

  ...adminRoutes,

  // ── CMS content pages (issue #110) ────────────────────────────
  // Catch-all registered last: every static route above (and every
  // /admin route) keeps match precedence, CMS pages resolve by path,
  // and anything else renders a clean 404 state.
  {
    path: '/:pathMatch(.*)*',
    name: 'cms-page',
    component: () => import('@/pages/CmsContentPage.vue')
  }
  // ── End CMS content pages (issue #110) ─────────────────────────
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

setupAdminGuard(router)

// Storefront: customer-only routes require a signed-in profile.
router.beforeEach(async (to) => {
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)
  if (!requiresAuth) return true

  const authStore = useAuthStore()
  await authStore.restoreSession()

  if (authStore.isAuthenticated) return true

  return { name: 'login', query: { redirect: to.fullPath } }
})

router.onError((error, to) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error('Router navigation error:', { to: to?.fullPath || to?.path, message, error })

  const isChunkLoadError =
    /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(message)
  const isAdminTarget = Boolean(to?.path?.startsWith('/admin'))

  if (isChunkLoadError && isAdminTarget) {
    const targetPath = to?.fullPath || '/admin/dashboard'
    if (window.location.pathname + window.location.search !== targetPath) {
      window.location.assign(targetPath)
    }
  }
})

export default router
