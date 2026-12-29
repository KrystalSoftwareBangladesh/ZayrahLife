import { expect, test } from '@playwright/test'
import {
  adminProfile,
  mockBackend,
  seedAuthSession
} from './support/backend'

/**
 * Admin smoke (issue #178): login → dashboard → CRUD in the major areas.
 *
 * All writes (category create/delete, blog post create, user create) are
 * answered by the in-repo mock backend — CI never writes to the shared
 * backend. Areas covered: catalog (categories), content (blog), accounts
 * (users), plus read smoke over orders/POS, customers and products.
 */

/** The open modal (FormModal and ConfirmModal share this root shape). */
function openModal(page: import('@playwright/test').Page) {
  return page.locator('div.fixed.inset-0.flex')
}

test('admin login lands on the dashboard', async ({ page }) => {
  const backend = await mockBackend(page, adminProfile())
  await page.goto('/admin/login')

  await page.getByPlaceholder('admin@zayrahlife.com').fill('admin@example.com')
  await page.getByPlaceholder('Enter password').fill('secret123')
  await page.locator('button[type="submit"]').click()

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  expect(backend.wasCalled('POST', '/api/v1/auth/login/')).toBe(true)
  expect(backend.wasCalled('GET', '/api/v1/users/me/')).toBe(true)
})

test('categories: create and delete a category', async ({ page }) => {
  const backend = await mockBackend(page, adminProfile())
  await seedAuthSession(page, adminProfile())
  await page.goto('/admin/categories')

  await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible()
  await expect(page.getByText('T-Shirts', { exact: true })).toBeVisible()

  // Create (write mocked).
  await page.getByRole('button', { name: 'Add Category' }).click()
  await openModal(page).getByPlaceholder('Category name').fill('E2E Category')
  await openModal(page).getByRole('button', { name: 'Save' }).click()

  const created = backend.findCall('POST', '/api/v1/categories/')
  expect(created?.body).toMatchObject({ name: 'E2E Category' })

  // Delete (write mocked).
  await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
  await openModal(page).getByRole('button', { name: 'Delete', exact: true }).click()

  expect(backend.wasCalled('DELETE', '/api/v1/categories/5/')).toBe(true)
})

test('blog: creates a blog post', async ({ page }) => {
  const backend = await mockBackend(page, adminProfile())
  await seedAuthSession(page, adminProfile())
  await page.goto('/admin/blog')

  await expect(page.getByRole('heading', { name: 'Blog Posts' })).toBeVisible()
  await page.getByRole('button', { name: 'New Post' }).click()

  const modal = openModal(page)
  await modal.locator('input[type="text"]').first().fill('E2E Smoke Post')
  await modal.locator('textarea').first().fill('A short summary.')
  await modal.locator('textarea').nth(1).fill('<p>Full post body.</p>')
  await modal.getByRole('button', { name: 'Create Post' }).click()

  const created = backend.findCall('POST', '/api/v1/blog/posts/')
  expect(created).toBeTruthy()
  expect(created?.body).toMatchObject({ title: 'E2E Smoke Post' })
})

test('users: creates a staff user', async ({ page }) => {
  const backend = await mockBackend(page, adminProfile())
  await seedAuthSession(page, adminProfile())
  await page.goto('/admin/users')

  await expect(page.getByRole('heading', { name: 'Users & Staff' })).toBeVisible()
  await page.getByRole('button', { name: '+ Create User' }).click()

  const modal = openModal(page)
  await modal.getByPlaceholder('username').fill('new-user')
  await modal.getByPlaceholder('Password', { exact: true }).fill('secret123')
  await modal.getByPlaceholder('Repeat password').fill('secret123')
  await modal.getByRole('button', { name: 'Create User' }).click()

  const created = backend.findCall('POST', '/api/v1/users/')
  expect(created?.body).toMatchObject({ username: 'new-user' })
})

test.describe('admin read smoke', () => {
  for (const [path, heading] of [
    ['/admin/orders', 'Billing / POS'],
    ['/admin/customers', 'Customers'],
    ['/admin/products', 'Products']
  ] as const) {
    test(`${path} renders`, async ({ page }) => {
      await mockBackend(page, adminProfile())
      await seedAuthSession(page, adminProfile())
      await page.goto(path)
      await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    })
  }
})
