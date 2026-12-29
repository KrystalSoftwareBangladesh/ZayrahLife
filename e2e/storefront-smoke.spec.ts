import { expect, test, type Page } from '@playwright/test'
import {
  fixtures,
  mockBackend,
  seedAuthSession,
  customerProfile
} from './support/backend'

/**
 * Storefront smoke (issue #178).
 *
 * Every API call is answered by the in-repo mock backend (see
 * `support/backend.ts`): the suite is offline, deterministic and never writes
 * to the shared backend. Write flows exercised here (register, add to cart,
 * place order, review/question submit) hit the mocks only.
 *
 * Note on session restore: the storefront router only resolves the saved
 * session on `meta.requiresAuth` routes, so signed-in flows start with a UI
 * sign-in (`/login?redirect=…`) and then navigate inside the SPA — a full page
 * load on a public route would come back as a guest.
 */

async function signIn(page: Page, redirectTo: string): Promise<void> {
  await page.goto(`/login?redirect=${redirectTo}`)
  await page.getByPlaceholder('you@example.com').fill('customer@example.com')
  await page.getByPlaceholder('Enter your password').fill('secret123')
  await page.getByRole('button', { name: 'Sign In' }).click()
  await expect(page).toHaveURL(new RegExp(redirectTo.replace(/\//g, '\\/')))
}

test.describe('storefront auth', () => {
  test('registers a new customer', async ({ page }) => {
    const backend = await mockBackend(page)
    await page.goto('/register')

    await page.getByPlaceholder('John').fill('Test')
    await page.getByPlaceholder('Doe').fill('Customer')
    await page.getByPlaceholder('you@example.com').fill('new@example.com')
    await page.getByPlaceholder('01XXXXXXXXX').fill('01712345678')
    await page.getByPlaceholder('At least 6 characters').fill('secret123')
    await page.getByPlaceholder('Re-enter your password').fill('secret123')
    await page.getByRole('button', { name: 'Create Account' }).click()

    await expect(page).not.toHaveURL(/register/)
    expect(backend.wasCalled('POST', '/api/v1/auth/register/')).toBe(true)
  })

  test('logs in and shows the customer in the header', async ({ page }) => {
    const backend = await mockBackend(page)
    await page.goto('/login')

    await page.getByPlaceholder('you@example.com').fill('customer@example.com')
    await page.getByPlaceholder('Enter your password').fill('secret123')
    await page.getByRole('button', { name: 'Sign In' }).click()

    await expect(page.getByText('Test Customer').first()).toBeVisible()
    expect(backend.wasCalled('POST', '/api/v1/auth/login/')).toBe(true)
    expect(backend.wasCalled('GET', '/api/v1/users/me/')).toBe(true)
  })

  test('signs out from the profile page', async ({ page }) => {
    await mockBackend(page, customerProfile())
    await seedAuthSession(page, customerProfile())

    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: 'Account Actions' })).toBeVisible()

    await page.getByRole('button', { name: 'Sign Out' }).click()

    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: 'Login' }).first()).toBeVisible()
  })
})

test.describe('storefront shopping journey', () => {
  test('browses the catalog, opens a product, adds to cart and places an order', async ({ page }) => {
    const backend = await mockBackend(page, customerProfile())

    // Sign in (mocked) and run the journey in one SPA session.
    await signIn(page, '/products')
    await expect(page.getByRole('heading', { name: 'All Products' })).toBeVisible()

    // Catalog browse → product detail.
    await page.getByText(fixtures.product.name).first().click()
    await expect(page).toHaveURL(/\/products\//)
    await expect(page.getByRole('heading', { level: 1, name: fixtures.product.name })).toBeVisible()

    // Add to cart (write mocked).
    await page.getByRole('button', { name: 'Add to Cart' }).first().click()
    await expect(page.getByRole('button', { name: 'Added to Cart!' })).toBeVisible()
    // The cart store syncs the new line asynchronously (a fresh line POSTs;
    // a line already on the server PATCHes its quantity).
    const cartWritten = () => backend.requests.some(call =>
      (call.method === 'POST' && call.path === '/api/v1/cart/items/')
      || (call.method === 'PATCH' && call.path.startsWith('/api/v1/cart/items/'))
    )
    await expect.poll(cartWritten).toBe(true)

    // Cart → checkout (SPA navigation keeps the session).
    await page.locator('a[href="/cart"]').first().click()
    await expect(page.getByRole('heading', { name: 'Shopping Cart' })).toBeVisible()
    await expect(page.getByText(fixtures.product.name).first()).toBeVisible()
    await page.getByRole('button', { name: 'Proceed to Checkout' }).click()
    await expect(page).toHaveURL(/\/checkout/)
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()

    // Pick the saved address and a delivery method (auto-selected when the
    // store has one; the explicit picks keep the flow deterministic).
    await page.locator('input[name="shipping-address"]').first().check()
    await page.locator('input[name="shipping-method"]').first().check()

    // Place the order (write mocked) → order detail.
    await page.getByRole('button', { name: 'Place Order' }).click()
    await expect(page).toHaveURL(/\/orders\/42/)
    await expect(page.getByText('INV-42').first()).toBeVisible()

    const confirm = backend.findCall('POST', '/api/v1/checkout/confirm/')
    expect(confirm).toBeTruthy()
    expect(confirm?.body).toMatchObject({
      shipping_address_id: fixtures.address.id,
      shipping_method_id: fixtures.shippingOption.shipping_method_id
    })
    expect(confirm?.body).toHaveProperty('idempotency_key')
  })
})

test.describe('storefront product engagement', () => {
  test('submits a product review', async ({ page }) => {
    const backend = await mockBackend(page, customerProfile())
    await signIn(page, `/products/${fixtures.product.id}`)

    const reviewCard = page.locator('div.bg-gray-50.rounded-xl').filter({ hasText: 'Write a Review' })
    await expect(reviewCard).toBeVisible()

    await reviewCard.getByRole('button', { name: 'Rate 5 star(s)' }).click()
    await reviewCard.locator('input').first().fill('Great shirt')
    await reviewCard.locator('textarea').first().fill('Breathable and well made.')
    await reviewCard.getByRole('button', { name: 'Submit Review' }).click()

    await expect(page.getByText('Thank you! Your review is pending moderation', { exact: false })).toBeVisible()
    const call = backend.findCall('POST', '/api/v1/reviews/')
    expect(call?.body).toMatchObject({ product: fixtures.product.id, rating: 5, title: 'Great shirt' })
  })

  test('asks a product question', async ({ page }) => {
    const backend = await mockBackend(page, customerProfile())
    await signIn(page, `/products/${fixtures.product.id}`)

    const questionCard = page.locator('div.bg-gray-50.rounded-xl').filter({ hasText: 'Have a Question?' })
    await expect(questionCard).toBeVisible()

    await questionCard.locator('textarea').first().fill('Does this run large?')
    await questionCard.getByRole('button', { name: 'Ask Question' }).click()

    await expect(page.getByText('Your question has been submitted', { exact: false })).toBeVisible()
    const call = backend.findCall('POST', `/api/v1/products/${fixtures.product.id}/questions/`)
    expect(call?.body).toMatchObject({ question: 'Does this run large?' })
  })
})
