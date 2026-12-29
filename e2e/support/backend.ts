import type { Page, Route } from '@playwright/test'

/**
 * In-repo mock backend for the E2E smoke suite (issue #178).
 *
 * Every `/api/v1/**` request is answered from these fixtures — no test ever
 * reaches the shared backend, so write flows (register, add to cart, place
 * order, review/question submit, admin CRUD) are stubbed at the network layer
 * and nothing can be created on the real API from CI.
 *
 * Dispatch order matters: specific paths first, then a generic fallback that
 * answers both paginated-list and report-envelope consumers:
 *   GET    → `{ count, next, previous, results: [], success: true, data: {} }`
 *   write  → `{}`
 *   DELETE → 204
 */

const PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAMLCwgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw=='

/** Deep-link-safe fixtures shared by the specs. */
export const fixtures = {
  product: {
    id: 1,
    name: 'Linen Shirt',
    slug: 'linen-shirt',
    category: 'Clothing',
    current_selling_price: '100.00',
    price: '100.00',
    description: 'A breathable linen shirt for everyday wear.',
    images: [PIXEL],
    is_active: true,
    is_out_of_stock: false,
    is_upcoming: false,
    price_histories: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    deleted_at: null,
    created_by: null,
    updated_by: null
  },
  cartLine: {
    id: 77,
    quantity: 1,
    product: {
      id: 1,
      name: 'Linen Shirt',
      current_selling_price: '100.00',
      image: PIXEL,
      stock: 10
    }
  },
  address: {
    id: 1,
    address_type: 'SHIPPING',
    first_name: 'Test',
    last_name: 'Customer',
    phone: '01712345678',
    city: 'Dhaka',
    state: 'Dhaka',
    country: 'Bangladesh',
    address_1: '12 Test Road',
    postcode: '1205',
    shipping_zone: 1,
    shipping_zone_name: 'Dhaka Metro',
    shipping_zone_code: 'DHK'
  },
  shippingOption: {
    shipping_method_id: 2,
    shipping_method_name: 'Standard Delivery',
    shipping_method_code: 'STD',
    base_charge: '5.00',
    shipping_charge: '5.00',
    is_free_shipping: false,
    free_shipping_threshold: null,
    zone_name: 'Dhaka Metro',
    zone_code: 'DHK'
  },
  validation: {
    is_valid: true,
    cart: {
      id: 1,
      items: [
        {
          id: 77,
          product_id: 1,
          product_name: 'Linen Shirt',
          quantity: 1,
          unit_price: '100.00',
          line_total: '100.00'
        }
      ]
    },
    pricing: {
      subtotal: '100.00',
      shipping_charge: '5.00',
      discount_total: '0.00',
      tax_total: '8.00',
      grand_total: '113.00'
    },
    shipping: null,
    errors: []
  },
  order: {
    id: 42,
    invoice_number: 'INV-42',
    status: 'PENDING',
    payment_status: 'UNPAID',
    channel: 'WEBSITE',
    items: [
      {
        id: 1,
        product_variant: null,
        product_name: 'Linen Shirt',
        product_slug: 'linen-shirt',
        product_id: 1,
        product_image: PIXEL,
        quantity: 1,
        unit_price: '100.00',
        original_unit_price: null,
        line_total: '100.00'
      }
    ],
    pricing: {
      subtotal: '100.00',
      shipping_charge: '5.00',
      discount_total: '0.00',
      tax_total: '8.00',
      grand_total: '113.00'
    },
    notes: null,
    created_at: '2026-01-10T10:00:00Z',
    sale_date: '2026-01-10',
    status_label: 'Pending'
  },
  review: {
    id: 1,
    rating: 5,
    title: 'Great shirt',
    body: 'Breathable and well made.',
    status: 2,
    is_verified_purchase: true,
    created_at: '2026-01-05T00:00:00Z',
    created_by: { id: 3, full_name: 'A Customer' }
  },
  question: {
    id: 1,
    question: 'Does this run large?',
    answer: 'It runs true to size.',
    asker_name: 'Curious Shopper',
    source: 'CUSTOMER',
    status: 'PUBLISHED',
    created_at: '2026-01-05T00:00:00Z',
    answered_at: '2026-01-06T00:00:00Z'
  },
  category: {
    id: 5,
    name: 'T-Shirts',
    slug: 't-shirts',
    description: null,
    parent: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    show_in_menu: true,
    is_featured: false,
    featured_icon: null
  }
}

export interface RecordedRequest {
  method: string
  path: string
  body: unknown
}

export interface MockBackend {
  /** Every intercepted API request, in order. */
  requests: RecordedRequest[]
  wasCalled(_method: string, _path: string): boolean
  findCall(_method: string, _path: string): RecordedRequest | undefined
}

function jsonResponse(route: Route, status: number, body: unknown): Promise<void> {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body)
  })
}

function pageOf(results: unknown[]): Record<string, unknown> {
  return { count: results.length, next: null, previous: null, results }
}

/** The mock admin profile: admin group + superuser ⇒ every `can()` passes. */
export function adminProfile(): Record<string, unknown> {
  return {
    id: 1,
    full_name: 'E2E Admin',
    first_name: 'E2E',
    middle_name: null,
    last_name: 'Admin',
    email: 'admin@example.com',
    username: 'e2e-admin',
    groups: [1],
    is_superadmin: true
  }
}

/** The mock signed-in customer profile. */
export function customerProfile(): Record<string, unknown> {
  return {
    id: 2,
    full_name: 'Test Customer',
    first_name: 'Test',
    middle_name: null,
    last_name: 'Customer',
    email: 'customer@example.com',
    username: 'e2e-customer',
    groups: []
  }
}

type Handler = (_body: unknown) => unknown

interface RouteRule {
  method: string
  pattern: RegExp
  respond: Handler
}

const rules: RouteRule[] = [
  // ── Auth & session ────────────────────────────────────────────
  { method: 'POST', pattern: /\/api\/v1\/auth\/login\/?$/, respond: () => ({ access: 'e2e-access', refresh: 'e2e-refresh' }) },
  { method: 'POST', pattern: /\/api\/v1\/auth\/refresh\/?$/, respond: () => ({ access: 'e2e-access-2', refresh: 'e2e-refresh-2' }) },
  {
    method: 'POST',
    pattern: /\/api\/v1\/auth\/register\/?$/,
    respond: body => ({
      message: 'Registration successful.',
      data: {
        id: 2,
        user_id: 2,
        email: (body as { email?: string })?.email ?? 'new@example.com',
        first_name: 'New',
        last_name: 'Customer',
        middle_name: '',
        phone: '01712345678',
        customer_type: 'RETAIL',
        created_at: '2026-01-01T00:00:00Z',
        access: 'e2e-access',
        refresh: 'e2e-refresh'
      }
    })
  },
  { method: 'POST', pattern: /\/api\/v1\/auth\/logout\/?$/, respond: () => ({}) },

  // ── Catalog (storefront) ──────────────────────────────────────
  { method: 'GET', pattern: /\/api\/v1\/products\/attribute-facets\/?$/, respond: () => [] },
  { method: 'GET', pattern: /\/api\/v1\/products\/[^/]+\/review-summary\/?$/, respond: () => ({ average_rating: 5, total_reviews: 1 }) },
  { method: 'GET', pattern: /\/api\/v1\/products\/[^/]+\/review-eligibility\/?$/, respond: () => ({ can_review: true, reason: null }) },
  { method: 'GET', pattern: /\/api\/v1\/products\/[^/]+\/reviews\/?$/, respond: () => pageOf([fixtures.review]) },
  { method: 'GET', pattern: /\/api\/v1\/products\/[^/]+\/questions\/?$/, respond: () => pageOf([fixtures.question]) },
  { method: 'POST', pattern: /\/api\/v1\/products\/[^/]+\/questions\/?$/, respond: () => ({ ...fixtures.question, id: 2, answer: null, status: 'PENDING', answered_at: null }) },
  { method: 'POST', pattern: /\/api\/v1\/reviews\/?$/, respond: () => ({ ...fixtures.review, id: 2, status: 1 }) },
  { method: 'GET', pattern: /\/api\/v1\/products\/?$/, respond: () => pageOf([fixtures.product]) },
  { method: 'GET', pattern: /\/api\/v1\/products\/[^/]+\/?$/, respond: () => fixtures.product },
  {
    method: 'GET',
    pattern: /\/api\/v1\/product-variants\/?$/,
    respond: () => pageOf([{ id: 101, product: 'Linen Shirt', sku: 'SKU-1', color: null, size: null, current_stock: 5 }])
  },
  { method: 'GET', pattern: /\/api\/v1\/categories\/roots\/?$/, respond: () => ({ results: [], categories: [] }) },
  { method: 'GET', pattern: /\/api\/v1\/categories\/children\/?$/, respond: () => ({ results: [], categories: [] }) },

  // ── Cart / checkout / orders (all writes mocked) ──────────────
  { method: 'GET', pattern: /\/api\/v1\/cart\/items\/?$/, respond: () => ({ results: [fixtures.cartLine], items: [fixtures.cartLine] }) },
  { method: 'POST', pattern: /\/api\/v1\/cart\/items\/?$/, respond: () => fixtures.cartLine },
  { method: 'PATCH', pattern: /\/api\/v1\/cart\/items\/[^/]+\/?$/, respond: () => fixtures.cartLine },
  { method: 'GET', pattern: /\/api\/v1\/customer-addresses\/?$/, respond: () => ({ results: [fixtures.address] }) },
  {
    method: 'GET',
    pattern: /\/api\/v1\/shipping\/zones\/available\/?$/,
    respond: () => ({
      results: [
        {
          id: 1,
          name: 'Dhaka Metro',
          code: 'DHK',
          description: 'Inside Dhaka',
          is_default: true,
          display_order: 1
        }
      ]
    })
  },
  {
    method: 'GET',
    pattern: /\/api\/v1\/shipping\/options\/?$/,
    respond: () => ({
      zone: { id: 1, name: 'Dhaka Metro', code: 'DHK' },
      cart_subtotal: '100.00',
      options: [fixtures.shippingOption]
    })
  },
  { method: 'POST', pattern: /\/api\/v1\/checkout\/validate\/?$/, respond: () => fixtures.validation },
  { method: 'POST', pattern: /\/api\/v1\/checkout\/confirm\/?$/, respond: () => fixtures.order },
  { method: 'GET', pattern: /\/api\/v1\/orders\/[^/]+\/?$/, respond: () => fixtures.order },

  // ── Admin writes exercised by the smoke CRUD (mocked) ─────────
  {
    method: 'POST',
    pattern: /\/api\/v1\/categories\/?$/,
    respond: body => ({ ...fixtures.category, id: 6, name: (body as { name?: string })?.name ?? 'New Category', slug: 'new-category' })
  },
  { method: 'PATCH', pattern: /\/api\/v1\/categories\/[^/]+\/?$/, respond: () => fixtures.category },
  { method: 'GET', pattern: /\/api\/v1\/categories\/?$/, respond: () => pageOf([fixtures.category]) },
  { method: 'POST', pattern: /\/api\/v1\/blog\/posts\/?$/, respond: () => ({ id: 9, title: 'E2E Post', slug: 'e2e-post', status: 'DRAFT' }) },
  { method: 'POST', pattern: /\/api\/v1\/users\/?$/, respond: () => ({ id: 3, username: 'new-user', email: 'new@example.com' }) }
]

/**
 * Installs the mock backend on a page. Every `/api/v1/**` request is
 * intercepted (whatever the API base URL is) so the suite runs offline.
 */
export async function mockBackend(page: Page, profile: Record<string, unknown> = customerProfile()): Promise<MockBackend> {
  const requests: RecordedRequest[] = []

  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const method = request.method()
    const url = new URL(request.url())
    let body: unknown = null
    if (['POST', 'PATCH', 'PUT'].includes(method)) {
      try {
        body = JSON.parse(request.postData() ?? 'null')
      } catch {
        body = request.postData()
      }
    }
    requests.push({ method, path: url.pathname, body })

    // The signed-in profile: admin vs customer depends on the caller's setup.
    if (/\/api\/v1\/users\/me\/?$/.test(url.pathname) && (method === 'GET' || method === 'PATCH')) {
      return jsonResponse(route, 200, { ...profile, ...((body as Record<string, unknown> | null) ?? {}) })
    }

    for (const rule of rules) {
      if (rule.method === method && rule.pattern.test(url.pathname)) {
        return jsonResponse(route, 200, rule.respond(body))
      }
    }

    // Generic fallback: satisfies paginated-list, report-envelope and
    // plain-object consumers alike. Never fails the page render.
    if (method === 'DELETE') return jsonResponse(route, 204, {})
    if (method === 'GET') {
      return jsonResponse(route, 200, {
        count: 0,
        next: null,
        previous: null,
        results: [],
        success: true,
        data: {}
      })
    }
    return jsonResponse(route, 200, {})
  })

  return {
    requests,
    wasCalled(method, path) {
      return requests.some(call => call.method === method && call.path === path)
    },
    findCall(method, path) {
      return requests.find(call => call.method === method && call.path === path)
    }
  }
}

/**
 * Seeds a signed-in session (storefront or admin) before the first navigation:
 * the stores restore from these localStorage keys and the mock backend answers
 * the profile fetch. No login click needed for tests that are not about login.
 */
export async function seedAuthSession(page: Page, profile: Record<string, unknown>): Promise<void> {
  await page.addInitScript(p => {
    localStorage.setItem('accessToken', 'e2e-access')
    localStorage.setItem('refreshToken', 'e2e-refresh')
    localStorage.setItem('adminUser', JSON.stringify(p))
  }, profile)
}
