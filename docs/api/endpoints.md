# Frontend API Endpoint Reference

This document is the authoritative inventory of all API operations integrated in the ZayrahLife frontend. Every entry lists the endpoint, its method, the API module that calls it, and where in the app that call is used.

## Summary Statistics
| Metric | Value |
|---|---|
| Total Unique Operations | 332 |
| GET | 140 |
| POST | 114 |
| PATCH | 37 |
| DELETE | 38 |
| PUT | 3 |

## 1. API Architecture

- **Client**: a single `HttpClient` class in [`src/api/http.ts`](../../src/api/http.ts), exported as `http` (also re-exported from [`src/api/index.ts`](../../src/api/index.ts)). Every endpoint call in the app goes through it.
- **Base URL**: `import.meta.env.VITE_API_BASE_URL`, falling back to `https://apizayrahlife.rkshaon.info` when the variable is absent. `.env.development` points at `http://localhost:8000`; `.env.staging` points at the hosted API.
- **Conventions**:
  - All endpoints use a trailing slash `/` and a `/api/v1/` prefix.
  - Requests and responses are JSON (`Content-Type: application/json`).
  - Authenticated requests carry `Authorization: Bearer <access token>`. Tokens live in `localStorage` (`accessToken`, `refreshToken`, plus `adminUser` for the cached profile). A request can opt out with `skipAuth: true`.
  - On `401`, the client refreshes the access token via `POST /api/v1/auth/refresh/` and replays the request. Concurrent requests queue behind one refresh (single-flight promise). If the refresh fails, tokens are cleared and a `auth:logout` window event is dispatched; `useAdminAuthStore` listens for it and resets the admin session.
  - Errors are thrown as `{ message, status, data }` (`message` from the backend `detail` or `message` field). A `204 No Content` resolves to `{}`.
  - Binary responses (invoice PDFs) go through `HttpClient.getBlob`, which shares the auth/refresh flow and parses the filename from `Content-Disposition`.
  - **Multipart** (`multipart/form-data`, e.g. file uploads) goes through `HttpClient.postForm(endpoint, form, method?)` — same bearer/refresh-and-replay flow and error shape as every JSON call; `requestRaw` lets a `FormData` body set its own `Content-Type` (fetch adds the boundary). Known tech debt: four hand-rolled `sendForm` copies of the same flow remain in [`blog.ts`](../../src/api/blog.ts), [`cms.ts`](../../src/api/cms.ts), [`email.ts`](../../src/api/email.ts), [`sms.ts`](../../src/api/sms.ts) and [`companySettings.ts`](../../src/api/companySettings.ts) (each only for its own upload calls); `productImages.ts` and `banners.ts` were already folded into `postForm`.
  - Some calls opt out of auth with `skipAuth: true` (login/register, password reset, email-verification confirm, public order tracking).
- **Layering**: [`src/api`](../../src/api) (endpoint calls, typed payloads) → [`src/stores`](../../src/stores) (Pinia stores, data mapping) → pages/components. Request/response interfaces live in [`src/api/types.ts`](../../src/api/types.ts).
- **Call sites**: the raw endpoint call-site dump lives in [`all_api_calls.txt`](../../all_api_calls.txt) — one line per `http.get/post/put/patch/delete/getBlob/postForm` call site in `src/api/*.ts` plus the `await fetch(` lines in `http.ts`. The multipart `sendForm(...)` call sites of the tech-debt copies above run outside `http` and are not in the dump. Only one call exists outside the API layer: `AdminOrdersPage.vue` calls `salesApi.getChannels()` directly.

## 2. API Operation Inventory

| Endpoint | Method | Domain | Service |
|---|---|---|---|
| `/api/v1/auth/login/` | POST | Auth | `authApi.login` (via `HttpClient`) |
| `/api/v1/auth/register/` | POST | Auth | `authApi.register` |
| `/api/v1/auth/logout/` | POST | Auth | `authApi.logout` (via `HttpClient`) |
| `/api/v1/auth/refresh/` | POST | Auth | `HttpClient` (internal, on 401) |
| `/api/v1/auth/password-reset/request/` | POST | Auth | `authApi.requestPasswordReset` |
| `/api/v1/auth/password-reset/confirm/` | POST | Auth | `authApi.confirmPasswordReset` |
| `/api/v1/users/me/` | GET | Auth | `authApi.getProfile` |
| `/api/v1/users/me/` | PATCH | Auth | `authApi.updateProfile` |
| `/api/v1/users/me/change-password/` | POST | Auth | `usersApi.changePassword` |
| `/api/v1/auth/email-verification/status/` | GET | Auth | `verificationApi.emailStatus` |
| `/api/v1/auth/email-verification/request/` | POST | Auth | `verificationApi.requestEmailVerification` |
| `/api/v1/auth/email-verification/confirm/` | POST | Auth | `verificationApi.confirmEmailVerification` (`{ token }`, `skipAuth`) |
| `/api/v1/auth/phone-verification/status/` | GET | Auth | `verificationApi.phoneStatus` |
| `/api/v1/auth/phone-verification/request/` | POST | Auth | `verificationApi.requestPhoneVerification` |
| `/api/v1/auth/phone-verification/confirm/` | POST | Auth | `verificationApi.confirmPhoneVerification` |
| `/api/v1/customers/` | GET | Customers | `customersApi.list` |
| `/api/v1/customers/` | POST | Customers | `customersApi.create` |
| `/api/v1/customers/{id}/` | GET | Customers | `customersApi.getById` |
| `/api/v1/customers/{id}/` | PATCH | Customers | `customersApi.update` |
| `/api/v1/customers/{id}/` | DELETE | Customers | `customersApi.delete` |
| `/api/v1/customers/me/sms-preferences/` | GET | Customers | `customersApi.getSmsPreferences` (the signed-in customer's own) |
| `/api/v1/customers/me/sms-preferences/` | PATCH | Customers | `customersApi.updateSmsPreferences` |
| `/api/v1/categories/` | GET | Categories | `categoriesApi.list` |
| `/api/v1/categories/` | POST | Categories | `categoriesApi.create` |
| `/api/v1/categories/{id}/` | GET | Categories | `categoriesApi.getById` |
| `/api/v1/categories/{id}/` | PATCH | Categories | `categoriesApi.update` |
| `/api/v1/categories/{id}/` | DELETE | Categories | `categoriesApi.delete` |
| `/api/v1/categories/roots/` | GET | Categories | `categoriesApi.roots` (navigation tree roots) |
| `/api/v1/categories/children/` | GET | Categories | `categoriesApi.children` (`?ids=` / `?slugs=`) |
| `/api/v1/categories/{id_or_slug}/price-range/` | GET | Categories | `categoriesApi.priceRange` |
| `/api/v1/products/` | GET | Products | `productsApi.list` |
| `/api/v1/products/` | POST | Products | `productsApi.create` |
| `/api/v1/products/{id}/` | GET | Products | `productsApi.getById` |
| `/api/v1/products/{id}/` | PATCH | Products | `productsApi.update` |
| `/api/v1/products/{id}/` | DELETE | Products | `productsApi.delete` |
| `/api/v1/products/attribute-facets/` | GET | Products | `productsApi.attributeFacets` (storefront filter facets) |
| `/api/v1/product-variants/` | GET | Products | `productVariantsApi.list` |
| `/api/v1/product-variants/` | POST | Products | `productVariantsApi.create` |
| `/api/v1/product-variants/{id}/` | PATCH | Products | `productVariantsApi.update` |
| `/api/v1/product-variants/{id}/` | DELETE | Products | `productVariantsApi.delete` |
| `/api/v1/brands/` | GET | Products | `brandsApi.list` (campaign selection picker) |
| `/api/v1/products/{id}/reviews/` | GET | Reviews | `reviewsApi.list` (approved + the caller's own pending) |
| `/api/v1/products/{id}/review-summary/` | GET | Reviews | `reviewsApi.summary` |
| `/api/v1/products/{id}/review-eligibility/` | GET | Reviews | `reviewsApi.eligibility` (authenticated) |
| `/api/v1/reviews/` | POST | Reviews | `reviewsApi.create` (Pending until moderation) |
| `/api/v1/reviews/` | GET | Reviews | `reviewsApi.listAll` (admin; `search`, `status` 1/2/3, `rating`, `product`) |
| `/api/v1/reviews/{id}/` | GET | Reviews | `reviewsApi.getById` (admin) |
| `/api/v1/reviews/{id}/approve/` | POST | Reviews | `reviewsApi.approve` (admin) |
| `/api/v1/reviews/{id}/reject/` | POST | Reviews | `reviewsApi.reject` (admin) |
| `/api/v1/products/{id}/questions/` | GET | Product Questions | `questionsApi.list` (published + the asker's own pending) |
| `/api/v1/products/{id}/questions/` | POST | Product Questions | `questionsApi.ask` (guest or signed-in) |
| `/api/v1/product-questions/` | GET | Product Questions | `questionsApi.listAll` (admin; `search`, `status`, `source`, `product`) |
| `/api/v1/product-questions/` | POST | Product Questions | `questionsApi.createFaq` (admin staff FAQ, published at once) |
| `/api/v1/product-questions/{id}/` | GET | Product Questions | `questionsApi.getById` (admin) |
| `/api/v1/product-questions/{id}/` | PATCH | Product Questions | `questionsApi.update` (admin) |
| `/api/v1/product-questions/{id}/` | DELETE | Product Questions | `questionsApi.remove` (admin, soft delete) |
| `/api/v1/product-questions/{id}/answer/` | POST | Product Questions | `questionsApi.answer` (admin; saves + publishes) |
| `/api/v1/product-questions/{id}/publish/` | POST | Product Questions | `questionsApi.publish` (admin; needs an answer) |
| `/api/v1/product-questions/{id}/hide/` | POST | Product Questions | `questionsApi.hide` (admin) |
| `/api/v1/campaigns/public/live/` | GET | Campaigns | `campaignsApi.listLive` (public) |
| `/api/v1/campaigns/public/{slug}/` | GET | Campaigns | `campaignsApi.getPublic` (public) |
| `/api/v1/campaigns/` | GET | Campaigns | `campaignsApi.list` (staff; `phase`, `state`, `search`) |
| `/api/v1/campaigns/` | POST | Campaigns | `campaignsApi.create` (draft) |
| `/api/v1/campaigns/{id}/` | GET | Campaigns | `campaignsApi.getById` |
| `/api/v1/campaigns/{id}/` | PATCH | Campaigns | `campaignsApi.update` (live campaigns: restricted field set) |
| `/api/v1/campaigns/{id}/` | DELETE | Campaigns | `campaignsApi.remove` (drafts only) |
| `/api/v1/campaigns/{id}/preview/` | POST | Campaigns | `campaignsApi.preview` |
| `/api/v1/campaigns/{id}/publish/` | POST | Campaigns | `campaignsApi.publish` (`{ start_now }`) |
| `/api/v1/campaigns/{id}/refresh-products/` | POST | Campaigns | `campaignsApi.refreshProducts` |
| `/api/v1/campaigns/{id}/cancel/` | POST | Campaigns | `campaignsApi.cancel` |
| `/api/v1/campaigns/{id}/clone/` | POST | Campaigns | `campaignsApi.clone` |
| `/api/v1/suppliers/` | GET | Suppliers | `suppliersApi.list` |
| `/api/v1/suppliers/` | POST | Suppliers | `suppliersApi.create` |
| `/api/v1/suppliers/{id}/` | GET | Suppliers | `suppliersApi.getById` |
| `/api/v1/suppliers/{id}/` | PATCH | Suppliers | `suppliersApi.update` |
| `/api/v1/suppliers/{id}/` | DELETE | Suppliers | `suppliersApi.delete` |
| `/api/v1/purchases/` | GET | Purchases | `purchasesApi.list` |
| `/api/v1/purchases/` | POST | Purchases | `purchasesApi.create` |
| `/api/v1/purchases/{id}/` | GET | Purchases | `purchasesApi.getById` |
| `/api/v1/purchases/{id}/` | PATCH | Purchases | `purchasesApi.update` |
| `/api/v1/purchases/{id}/` | DELETE | Purchases | `purchasesApi.delete` |
| `/api/v1/purchases/{id}/confirm/` | POST | Purchases | `purchasesApi.confirm` |
| `/api/v1/purchases/{id}/cancel/` | POST | Purchases | `purchasesApi.cancel` |
| `/api/v1/cart/items/` | GET | Cart | `cartApi.list` |
| `/api/v1/cart/items/` | POST | Cart | `cartApi.add` |
| `/api/v1/cart/items/{id}/` | PATCH | Cart | `cartApi.update` |
| `/api/v1/cart/items/{id}/` | DELETE | Cart | `cartApi.remove` |
| `/api/v1/checkout/validate/` | POST | Checkout | `checkoutApi.validate` |
| `/api/v1/checkout/confirm/` | POST | Checkout | `checkoutApi.confirm` (sends the `Idempotency-Key` header) |
| `/api/v1/orders/` | GET | Orders | `ordersApi.list` (the signed-in customer's own orders) |
| `/api/v1/orders/{id}/` | GET | Orders | `ordersApi.getById` |
| `/api/v1/orders/{id}/cancel/` | POST | Orders | `ordersApi.cancel` (PENDING only) |
| `/api/v1/orders/{id}/invoice/` | GET | Orders | `ordersApi.downloadInvoice` (PDF via `HttpClient.getBlob`) |
| `/api/v1/sales/track/{invoice_number}/` | GET | Orders | `ordersApi.trackOrderByInvoice` (public, `skipAuth`) |
| `/api/v1/customer-addresses/` | GET | Customers | `customerAddressesApi.list` |
| `/api/v1/customer-addresses/` | POST | Customers | `customerAddressesApi.create` |
| `/api/v1/customer-addresses/{id}/` | PATCH | Customers | `customerAddressesApi.update` |
| `/api/v1/shipping/options/` | GET | Shipping | `shippingApi.getOptions` (`?address_id=`) |
| `/api/v1/shipping/zones/available/` | GET | Shipping | `shippingApi.getAvailableZones` |
| `/api/v1/sales/channels/` | GET | Sales | `salesApi.getChannels` (called directly by `AdminOrdersPage.vue`) |
| `/api/v1/sales/statuses/` | GET | Sales | `salesApi.getStatuses` |
| `/api/v1/sales/` | GET | Sales | `salesApi.list` |
| `/api/v1/sales/` | POST | Sales | `salesApi.create` |
| `/api/v1/sales/{id}/` | GET | Sales | `salesApi.getById` |
| `/api/v1/sales/{id}/` | PATCH | Sales | `salesApi.update` |
| `/api/v1/sales/{id}/` | PUT | Sales | `salesApi.replace` (defined; no caller yet) |
| `/api/v1/sales/{id}/` | DELETE | Sales | `salesApi.delete` |
| `/api/v1/payment-methods/` | GET | Payment methods | `paymentMethodsApi.list` |
| `/api/v1/payment-methods/` | POST | Payment methods | `paymentMethodsApi.create` |
| `/api/v1/payment-methods/{id}/` | GET | Payment methods | `paymentMethodsApi.getById` |
| `/api/v1/payment-methods/{id}/` | PATCH | Payment methods | `paymentMethodsApi.update` |
| `/api/v1/payment-methods/{id}/` | DELETE | Payment methods | `paymentMethodsApi.delete` |
| `/api/v1/chart-of-accounts/` | GET | Accounting | `accountsApi.list` |
| `/api/v1/chart-of-accounts/` | POST | Accounting | `accountsApi.create` |
| `/api/v1/chart-of-accounts/{id}/` | GET | Accounting | `accountsApi.getById` |
| `/api/v1/chart-of-accounts/{id}/` | PATCH | Accounting | `accountsApi.update` |
| `/api/v1/chart-of-accounts/{id}/` | DELETE | Accounting | `accountsApi.delete` |
| `/api/v1/transactions/` | GET | Accounting | `transactionsApi.list` |
| `/api/v1/transactions/` | POST | Accounting | `transactionsApi.create` |
| `/api/v1/transactions/{id}/` | GET | Accounting | `transactionsApi.getById` |
| `/api/v1/transactions/{id}/` | PATCH | Accounting | `transactionsApi.update` |
| `/api/v1/transactions/{id}/` | DELETE | Accounting | `transactionsApi.delete` |
| `/api/v1/transactions/{id}/post/` | POST | Accounting | `transactionsApi.post` |
| `/api/v1/transactions/statuses/` | GET | Accounting | `transactionsApi.getStatuses` |
| `/api/v1/transactions/types/` | GET | Accounting | `transactionsApi.getTypes` |
| `/api/v1/products/{id}/product-images/` | GET | Product images | `productImagesApi.listForProduct` (the admin gallery) |
| `/api/v1/product-images/` | GET | Product images | `productImagesApi.list` (defined; the gallery loads per product) |
| `/api/v1/product-images/summary/` | GET | Product images | `productImagesApi.summary` (defined; no caller yet) |
| `/api/v1/product-images/{id}/` | GET | Product images | `productImagesApi.getById` (defined; no caller yet) |
| `/api/v1/product-images/` | POST | Product images | `productImagesApi.upload` (multipart) |
| `/api/v1/product-images/bulk-upload/` | POST | Product images | `productImagesApi.bulkUpload` (multipart) |
| `/api/v1/product-images/{id}/` | PATCH | Product images | `productImagesApi.update` |
| `/api/v1/product-images/{id}/` | DELETE | Product images | `productImagesApi.remove` |
| `/api/v1/product-images/{id}/set-default/` | POST | Product images | `productImagesApi.setDefault` |
| `/api/v1/product-images/{id}/reorder/` | POST | Product images | `productImagesApi.reorder` (`{ display_order }`, 0-based index) |
| `/api/v1/product-images/{id}/replace-image/` | POST | Product images | `productImagesApi.replaceImage` (multipart) |
| `/api/v1/product-images/{id}/optimize/` | POST | Product images | `productImagesApi.optimize` |
| `/api/v1/product-images/bulk-optimize/` | POST | Product images | `productImagesApi.bulkOptimize` (`?ids=`) |
| `/api/v1/product-images/bulk-optimize/async/` | POST | Product images | `productImagesApi.bulkOptimizeAsync` (defined; no caller yet) |
| `/api/v1/product-images/bulk-optimize/status/` | GET | Product images | `productImagesApi.bulkOptimizeStatus` (defined; no caller yet) |
| `/api/v1/product-images/recalculate-resolution/` | POST | Product images | `productImagesApi.recalculateResolution` (202 background run) |
| `/api/v1/product-images/recalculate-resolution/status/` | GET | Product images | `productImagesApi.recalculateResolutionStatus` (run polling) |
| `/api/v1/banners/` | GET | Banners & placements | `bannersApi.listPublic` (storefront display rows; staff `bannersApi.list` shares the route, defined with no caller yet) |
| `/api/v1/banners/available/` | GET | Banners & placements | `bannersApi.available` (campaign banner picker) |
| `/api/v1/banners/{id}/` | GET | Banners & placements | `bannersApi.getById` / `bannersApi.listDisplayByIds` (one call per id) |
| `/api/v1/banners/` | POST | Banners & placements | `bannersApi.create` (multipart via `postForm`) |
| `/api/v1/banners/{id}/` | PATCH | Banners & placements | `bannersApi.update` (multipart via `postForm`; defined, no caller yet) |
| `/api/v1/banners/{id}/` | DELETE | Banners & placements | `bannersApi.remove` (defined; no caller yet) |
| `/api/v1/banners/reorder/` | POST | Banners & placements | `bannersApi.reorder` (defined; no caller yet) |
| `/api/v1/placements/` | GET | Banners & placements | `placementsApi.list` (home strip, campaign picker) |
| `/api/v1/placements/{id}/` | GET | Banners & placements | `placementsApi.getById` (defined; no caller yet) |
| `/api/v1/placements/` | POST | Banners & placements | `placementsApi.create` (campaign picker, inline) |
| `/api/v1/placements/{id}/` | PATCH | Banners & placements | `placementsApi.update` (defined; no caller yet) |
| `/api/v1/placements/{id}/` | DELETE | Banners & placements | `placementsApi.remove` (defined; no caller yet) |
| `/api/v1/blog/posts/` | GET | Blog | `blogApi.listPosts` |
| `/api/v1/blog/posts/{id_or_slug}/` | GET | Blog | `blogApi.getPost` (a read records a view) |
| `/api/v1/blog/posts/` | POST | Blog | `blogApi.createPost` (JSON, or multipart with a cover image) |
| `/api/v1/blog/posts/{id_or_slug}/` | PATCH | Blog | `blogApi.updatePost` (JSON, or multipart) |
| `/api/v1/blog/posts/{id_or_slug}/` | DELETE | Blog | `blogApi.deletePost` (soft delete) |
| `/api/v1/blog/posts/{id_or_slug}/publish/` | POST | Blog | `blogApi.publishPost` |
| `/api/v1/blog/posts/{id_or_slug}/unpublish/` | POST | Blog | `blogApi.unpublishPost` |
| `/api/v1/blog/posts/{id_or_slug}/tags/` | GET | Blog | `blogApi.listPostTags` (bare list; tags are not embedded) |
| `/api/v1/blog/posts/{id_or_slug}/tags/add/` | POST | Blog | `blogApi.addPostTags` (deployed route is `tags/add/`; defined, no caller yet) |
| `/api/v1/blog/posts/{id_or_slug}/tags/{tagId}/` | DELETE | Blog | `blogApi.removePostTag` (defined; no caller yet) |
| `/api/v1/blog/posts/{id_or_slug}/categories/` | POST | Blog | `blogApi.addPostCategories` |
| `/api/v1/blog/posts/{id_or_slug}/categories/{categoryId}/` | DELETE | Blog | `blogApi.removePostCategory` |
| `/api/v1/blog/posts/categories/` | GET | Blog | `blogApi.listBlogCategories` (with published-post counts) |
| `/api/v1/blog/posts/most-viewed/` | GET | Blog | `blogApi.listMostViewed` |
| `/api/v1/blog/tags/` | GET | Blog | `blogApi.listTags` |
| `/api/v1/blog/tags/{id}/` | GET | Blog | `blogApi.getTag` (defined; no caller yet) |
| `/api/v1/blog/tags/` | POST | Blog | `blogApi.createTag` |
| `/api/v1/blog/tags/{id}/` | PATCH | Blog | `blogApi.updateTag` |
| `/api/v1/blog/tags/{id}/` | DELETE | Blog | `blogApi.deleteTag` (soft delete) |
| `/api/v1/blog/tags/counts/` | GET | Blog | `blogApi.listTagCounts` |
| `/api/v1/blog/tags/{id}/fix-name/` | POST | Blog | `blogApi.fixTagName` |
| `/api/v1/blog/tags/fix-names/` | POST | Blog | `blogApi.fixTagNames` (`?ids=` / `?slugs=` scope) |
| `/api/v1/wishlists/` | GET | Wishlist | `wishlistApi.list` (auth-gated; 401 anonymous) |
| `/api/v1/wishlists/` | POST | Wishlist | `wishlistApi.add` (`{ product }`; idempotent) |
| `/api/v1/wishlists/{rowId}/` | DELETE | Wishlist | `wishlistApi.remove` (removal by **row id**) |
| `/api/v1/cms/public/pages/` | GET | CMS | `cmsPublicApi.getPage` (`?path=` / `?slug=`), `cmsPublicApi.listPages`, `cmsApi.listPublic` |
| `/api/v1/cms/public/navigation/{key}/` | GET | CMS | `cmsPublicApi.getNavigation` (404 → `[]`, keeps static links) |
| `/api/v1/cms/public/sitemap/` | GET | CMS | `cmsPublicApi.getSitemap` |
| `/api/v1/cms/public/preview/{token}/` | GET | CMS | `cmsPublicApi.getPreview` |
| `/api/v1/cms/pages/` | GET | CMS | `cmsPagesApi.list` (staff; `search` only), `cmsApi.listStaff` |
| `/api/v1/cms/pages/{id}/` | GET | CMS | `cmsPagesApi.getById` (detail carries the `sections` composition) |
| `/api/v1/cms/pages/` | POST | CMS | `cmsPagesApi.create` |
| `/api/v1/cms/pages/{id}/` | PATCH | CMS | `cmsPagesApi.update` (PATCH, not PUT) |
| `/api/v1/cms/pages/{id}/` | DELETE | CMS | `cmsPagesApi.remove` |
| `/api/v1/cms/pages/{id}/publish/` | POST | CMS | `cmsPagesApi.publish` |
| `/api/v1/cms/pages/{id}/unpublish/` | POST | CMS | `cmsPagesApi.unpublish` |
| `/api/v1/cms/pages/{id}/archive/` | POST | CMS | `cmsPagesApi.archive` |
| `/api/v1/cms/pages/{id}/restore/` | POST | CMS | `cmsPagesApi.restore` (pages only — global sections have no `restore/`) |
| `/api/v1/cms/pages/{id}/revisions/` | GET | CMS | `cmsPagesApi.revisions` |
| `/api/v1/cms/pages/{id}/rollback/` | POST | CMS | `cmsPagesApi.rollback` (`{ revision_id }`) |
| `/api/v1/cms/pages/{id}/preview-token/` | POST | CMS | `cmsPagesApi.previewToken` |
| `/api/v1/cms/pages/{id}/sections/` | POST | CMS | `cmsPagesApi.addSection` (add row; **no GET** on this collection) |
| `/api/v1/cms/pages/{id}/sections/{sectionId}/` | GET | CMS | `cmsPagesApi.getSection` (single row) |
| `/api/v1/cms/pages/{id}/sections/{sectionId}/` | PATCH | CMS | `cmsPagesApi.updateSection` |
| `/api/v1/cms/pages/{id}/sections/{sectionId}/` | DELETE | CMS | `cmsPagesApi.removeSection` |
| `/api/v1/cms/pages/{id}/sections/{sectionId}/duplicate/` | POST | CMS | `cmsPagesApi.duplicateSection` |
| `/api/v1/cms/pages/{id}/sections/reorder/` | PUT | CMS | `cmsPagesApi.reorderSections` (`{ order }` of row ids) |
| `/api/v1/cms/sections/` | GET | CMS | `cmsSectionsApi.list` (global sections) |
| `/api/v1/cms/sections/{id}/` | GET | CMS | `cmsSectionsApi.getById` |
| `/api/v1/cms/sections/` | POST | CMS | `cmsSectionsApi.create` |
| `/api/v1/cms/sections/{id}/` | PATCH | CMS | `cmsSectionsApi.update` |
| `/api/v1/cms/sections/{id}/` | DELETE | CMS | `cmsSectionsApi.remove` |
| `/api/v1/cms/sections/{id}/publish/` | POST | CMS | `cmsSectionsApi.publish` |
| `/api/v1/cms/sections/{id}/unpublish/` | POST | CMS | `cmsSectionsApi.unpublish` |
| `/api/v1/cms/sections/{id}/archive/` | POST | CMS | `cmsSectionsApi.archive` (no `restore/` for global sections) |
| `/api/v1/cms/sections/{id}/rollback/` | POST | CMS | `cmsSectionsApi.rollback` (`{ revision_id }`) |
| `/api/v1/cms/sections/{id}/revisions/` | GET | CMS | `cmsSectionsApi.revisions` |
| `/api/v1/cms/sections/{id}/references/` | GET | CMS | `cmsSectionsApi.references` (pages using the section) |
| `/api/v1/cms/sections/{id}/preview-token/` | POST | CMS | `cmsSectionsApi.previewToken` |
| `/api/v1/cms/section-types/` | GET | CMS | `cmsSectionTypesApi.list` |
| `/api/v1/cms/navigation/` | GET | CMS | `cmsNavigationApi.listMenus` |
| `/api/v1/cms/navigation/{id}/` | GET | CMS | `cmsNavigationApi.getMenu` (menu with nested items) |
| `/api/v1/cms/navigation/` | POST | CMS | `cmsNavigationApi.createMenu` |
| `/api/v1/cms/navigation/{id}/` | PATCH | CMS | `cmsNavigationApi.updateMenu` (name/key; `is_active` is not writable) |
| `/api/v1/cms/navigation/{id}/` | DELETE | CMS | `cmsNavigationApi.removeMenu` |
| `/api/v1/cms/navigation/{menuId}/items/` | POST | CMS | `cmsNavigationApi.createItem` |
| `/api/v1/cms/navigation/{menuId}/items/{itemId}/` | GET | CMS | `cmsNavigationApi.getItem` (defined; the workspace reads the whole menu) |
| `/api/v1/cms/navigation/{menuId}/items/{itemId}/` | PATCH | CMS | `cmsNavigationApi.updateItem` |
| `/api/v1/cms/navigation/{menuId}/items/{itemId}/` | DELETE | CMS | `cmsNavigationApi.removeItem` |
| `/api/v1/cms/navigation/{menuId}/items/reorder/` | PUT | CMS | `cmsNavigationApi.reorderItems` (`{ parent, order }`) |
| `/api/v1/cms/media/images/` | GET | CMS | `cmsMediaApi.listImages` |
| `/api/v1/cms/media/images/{id}/` | GET | CMS | `cmsMediaApi.getImage` (defined; the library lists rows) |
| `/api/v1/cms/media/images/` | POST | CMS | `cmsMediaApi.createImage` (multipart via `sendForm`) |
| `/api/v1/cms/media/images/{id}/` | PATCH | CMS | `cmsMediaApi.updateImage` (multipart via `sendForm`) |
| `/api/v1/cms/media/images/{id}/` | DELETE | CMS | `cmsMediaApi.removeImage` (dependency refusals surface verbatim) |
| `/api/v1/cms/media/documents/` | GET | CMS | `cmsMediaApi.listDocuments` |
| `/api/v1/cms/media/documents/{id}/` | GET | CMS | `cmsMediaApi.getDocument` (defined; the library lists rows) |
| `/api/v1/cms/media/documents/` | POST | CMS | `cmsMediaApi.createDocument` (multipart via `sendForm`) |
| `/api/v1/cms/media/documents/{id}/` | PATCH | CMS | `cmsMediaApi.updateDocument` (multipart via `sendForm`) |
| `/api/v1/cms/media/documents/{id}/` | DELETE | CMS | `cmsMediaApi.removeDocument` |
| `/api/v1/cms/media-config/` | GET | CMS | `cmsMediaApi.getMediaConfig` (upload size/format rules) |
| `/api/v1/cms/media-config/` | PATCH | CMS | `cmsMediaApi.updateMediaConfig` (defined; no caller yet) |
| `/api/v1/cms/redirects/` | GET | CMS | `cmsRedirectsApi.list` (read-only surface — no write routes exist) |
| `/api/v1/cms/redirects/{id}/` | GET | CMS | `cmsRedirectsApi.getById` (defined; no caller yet) |
| `/api/v1/cms/redirects/resolve/` | GET | CMS | `cmsRedirectsApi.resolve` (`?path=`; defined, no caller yet; 404 = no redirect) |
| `/api/v1/cms/audit-logs/` | GET | CMS | `cmsAuditApi.list` (defined; no caller yet) |
| `/api/v1/email-templates/` | GET | Email marketing | `emailTemplatesApi.list` |
| `/api/v1/email-templates/{id}/` | GET | Email marketing | `emailTemplatesApi.getById` (defined; no caller yet) |
| `/api/v1/email-templates/` | POST | Email marketing | `emailTemplatesApi.create` |
| `/api/v1/email-templates/{id}/` | PATCH | Email marketing | `emailTemplatesApi.update` |
| `/api/v1/email-templates/{id}/` | DELETE | Email marketing | `emailTemplatesApi.remove` (soft delete) |
| `/api/v1/email-templates/preview/` | POST | Email marketing | `emailTemplatesApi.preview` (collection-level, `{ subject, body, … }`) |
| `/api/v1/email-campaigns/` | GET | Email marketing | `emailCampaignsApi.list` (`status`, `audience_type`, `search`) |
| `/api/v1/email-campaigns/{id}/` | GET | Email marketing | `emailCampaignsApi.getById` |
| `/api/v1/email-campaigns/` | POST | Email marketing | `emailCampaignsApi.create` (always a draft) |
| `/api/v1/email-campaigns/{id}/` | PATCH | Email marketing | `emailCampaignsApi.update` (draft/scheduled only; **no DELETE** — cancel only) |
| `/api/v1/email-campaigns/{id}/preview/` | GET | Email marketing | `emailCampaignsApi.preview` (**GET**, not POST) |
| `/api/v1/email-campaigns/{id}/send/` | POST | Email marketing | `emailCampaignsApi.send` (`{ scheduled_at? }`; answers campaign + `warnings[]`) |
| `/api/v1/email-campaigns/{id}/cancel/` | POST | Email marketing | `emailCampaignsApi.cancel` |
| `/api/v1/email-campaigns/{id}/test-send/` | POST | Email marketing | `emailCampaignsApi.testSend` (`{ email }`; answers a log row) |
| `/api/v1/email-campaigns/summary/` | GET | Email marketing | `emailCampaignsApi.summary` (`?period=`) |
| `/api/v1/email-contact-lists/` | GET | Email marketing | `emailContactListsApi.list` |
| `/api/v1/email-contact-lists/{id}/` | GET | Email marketing | `emailContactListsApi.getById` (defined; the detail modal uses the list + contacts) |
| `/api/v1/email-contact-lists/` | POST | Email marketing | `emailContactListsApi.create` (multipart: create + first import in one call) |
| `/api/v1/email-contact-lists/{id}/` | DELETE | Email marketing | `emailContactListsApi.remove` |
| `/api/v1/email-contact-lists/import-preview/` | POST | Email marketing | `emailContactListsApi.importPreview` (multipart; dry run) |
| `/api/v1/email-contact-lists/{id}/import-preview/` | POST | Email marketing | `emailContactListsApi.appendPreview` (multipart; dry run) |
| `/api/v1/email-contact-lists/{id}/import/` | POST | Email marketing | `emailContactListsApi.append` (multipart; needs `consent_confirmed`) |
| `/api/v1/email-contact-lists/{id}/contacts/` | GET | Email marketing | `emailContactListsApi.contacts` |
| `/api/v1/email-contact-lists/summary/` | GET | Email marketing | `emailContactListsApi.summary` |
| `/api/v1/email-do-not-message/` | GET | Email marketing | `emailDoNotMessageApi.list` |
| `/api/v1/email-do-not-message/` | POST | Email marketing | `emailDoNotMessageApi.create` |
| `/api/v1/email-do-not-message/{id}/` | DELETE | Email marketing | `emailDoNotMessageApi.remove` |
| `/api/v1/email-do-not-message/summary/` | GET | Email marketing | `emailDoNotMessageApi.summary` |
| `/api/v1/email-logs/` | GET | Email marketing | `emailLogsApi.list` (`campaign`, `email_type`, `status`, `provider`) |
| `/api/v1/email-logs/{id}/` | GET | Email marketing | `emailLogsApi.getById` (defined; no caller yet) |
| `/api/v1/email-logs/send-test/` | POST | Email marketing | `emailLogsApi.sendTest` |
| `/api/v1/email-logs/summary/` | GET | Email marketing | `emailLogsApi.summary` (`?period=`) |
| `/api/v1/email/unsubscribe/` | GET | Email marketing | `emailUnsubscribeApi.verify` (`?token=`; public) |
| `/api/v1/email/unsubscribe/` | POST | Email marketing | `emailUnsubscribeApi.unsubscribe` (`?token=`; public) |
| `/api/v1/sms-templates/` | GET | SMS marketing | `smsTemplatesApi.list` |
| `/api/v1/sms-templates/{id}/` | GET | SMS marketing | `smsTemplatesApi.getById` (defined; no caller yet) |
| `/api/v1/sms-templates/` | POST | SMS marketing | `smsTemplatesApi.create` |
| `/api/v1/sms-templates/{id}/` | PATCH | SMS marketing | `smsTemplatesApi.update` |
| `/api/v1/sms-templates/{id}/` | DELETE | SMS marketing | `smsTemplatesApi.remove` (soft delete) |
| `/api/v1/sms-templates/preview/` | POST | SMS marketing | `smsTemplatesApi.preview` (renders; answers characters/encoding/parts) |
| `/api/v1/sms-campaigns/` | GET | SMS marketing | `smsCampaignsApi.list` (`status`, `audience_type`, `search`) |
| `/api/v1/sms-campaigns/{id}/` | GET | SMS marketing | `smsCampaignsApi.getById` |
| `/api/v1/sms-campaigns/` | POST | SMS marketing | `smsCampaignsApi.create` (draft; `sender_type` MASKED/NON_MASKED) |
| `/api/v1/sms-campaigns/{id}/` | PATCH | SMS marketing | `smsCampaignsApi.update` (draft/scheduled only; **no DELETE** — cancel only) |
| `/api/v1/sms-campaigns/{id}/preview/` | GET | SMS marketing | `smsCampaignsApi.preview` (**GET**; includes `total_parts`) |
| `/api/v1/sms-campaigns/{id}/send/` | POST | SMS marketing | `smsCampaignsApi.send` (`{ scheduled_at? }`; answers campaign + `warnings[]`) |
| `/api/v1/sms-campaigns/{id}/cancel/` | POST | SMS marketing | `smsCampaignsApi.cancel` |
| `/api/v1/sms-campaigns/{id}/test-send/` | POST | SMS marketing | `smsCampaignsApi.testSend` (`{ phone }`) |
| `/api/v1/sms-campaigns/summary/` | GET | SMS marketing | `smsCampaignsApi.summary` (`?period=`) |
| `/api/v1/sms-contact-lists/` | GET | SMS marketing | `smsContactListsApi.list` |
| `/api/v1/sms-contact-lists/{id}/` | GET | SMS marketing | `smsContactListsApi.getById` (defined; no caller yet) |
| `/api/v1/sms-contact-lists/` | POST | SMS marketing | `smsContactListsApi.create` (multipart; `add_leading_zero`) |
| `/api/v1/sms-contact-lists/{id}/` | DELETE | SMS marketing | `smsContactListsApi.remove` |
| `/api/v1/sms-contact-lists/import-preview/` | POST | SMS marketing | `smsContactListsApi.importPreview` (multipart; dry run) |
| `/api/v1/sms-contact-lists/{id}/import-preview/` | POST | SMS marketing | `smsContactListsApi.appendPreview` (multipart; dry run) |
| `/api/v1/sms-contact-lists/{id}/import/` | POST | SMS marketing | `smsContactListsApi.append` (multipart; `source` + `consent_confirmed`) |
| `/api/v1/sms-contact-lists/{id}/contacts/` | GET | SMS marketing | `smsContactListsApi.contacts` |
| `/api/v1/sms-contact-lists/summary/` | GET | SMS marketing | `smsContactListsApi.summary` |
| `/api/v1/sms-do-not-message/` | GET | SMS marketing | `smsDoNotMessageApi.list` |
| `/api/v1/sms-do-not-message/` | POST | SMS marketing | `smsDoNotMessageApi.create` |
| `/api/v1/sms-do-not-message/{id}/` | DELETE | SMS marketing | `smsDoNotMessageApi.remove` |
| `/api/v1/sms-do-not-message/summary/` | GET | SMS marketing | `smsDoNotMessageApi.summary` |
| `/api/v1/sms-logs/` | GET | SMS marketing | `smsLogsApi.list` (`campaign`, `sms_type`, `status`, `provider`) |
| `/api/v1/sms-logs/{id}/` | GET | SMS marketing | `smsLogsApi.getById` (defined; no caller yet) |
| `/api/v1/sms-logs/send-test/` | POST | SMS marketing | `smsLogsApi.sendTest` |
| `/api/v1/sms-logs/{id}/check-status/` | POST | SMS marketing | `smsLogsApi.checkStatus` (delivery report pull) |
| `/api/v1/sms-logs/summary/` | GET | SMS marketing | `smsLogsApi.summary` (`?period=`) |
| `/api/v1/company-settings/` | GET | Company settings | `companySettingsApi.get` |
| `/api/v1/company-settings/` | PATCH | Company settings | `companySettingsApi.update` |
| `/api/v1/company-settings/logo/` | POST | Company settings | `companySettingsApi.uploadLogo` (multipart via `sendForm`) |
| `/api/v1/company-settings/logo/` | DELETE | Company settings | `companySettingsApi.removeLogo` |
| `/api/v1/email/order-notification-recipients/` | GET | Order notifications | `orderNotificationRecipientsApi.list` |
| `/api/v1/email/order-notification-recipients/{id}/` | GET | Order notifications | `orderNotificationRecipientsApi.getById` (defined; no caller yet) |
| `/api/v1/email/order-notification-recipients/` | POST | Order notifications | `orderNotificationRecipientsApi.create` |
| `/api/v1/email/order-notification-recipients/{id}/` | PATCH | Order notifications | `orderNotificationRecipientsApi.update` (`is_active` pauses) |
| `/api/v1/email/order-notification-recipients/{id}/` | DELETE | Order notifications | `orderNotificationRecipientsApi.remove` |
| `/api/v1/attributes/` | GET | Attributes | `attributesApi.list` (`search`, `is_filterable`, `group`, `ordering`) |
| `/api/v1/attributes/{id}/` | GET | Attributes | `attributesApi.getById` (defined; no caller yet) |
| `/api/v1/attributes/` | POST | Attributes | `attributesApi.create` |
| `/api/v1/attributes/{id}/` | PATCH | Attributes | `attributesApi.update` |
| `/api/v1/attributes/{id}/` | DELETE | Attributes | `attributesApi.remove` (400 while a product uses its values) |
| `/api/v1/attribute-values/` | GET | Attributes | `attributeValuesApi.list` (`search`, `attribute`, `ordering`) |
| `/api/v1/attribute-values/{id}/` | GET | Attributes | `attributeValuesApi.getById` (defined; no caller yet) |
| `/api/v1/attribute-values/` | POST | Attributes | `attributeValuesApi.create` (get-or-create: 200/201) |
| `/api/v1/attribute-values/{id}/` | PATCH | Attributes | `attributeValuesApi.update` |
| `/api/v1/attribute-values/{id}/` | DELETE | Attributes | `attributeValuesApi.remove` (400 while in use) |
| `/api/v1/analytics/heartbeat/` | POST | Analytics | `analyticsApi.heartbeat` (public; `useVisitorPresence`) |
| `/api/v1/analytics/live-visitors/` | GET | Analytics | `analyticsApi.liveVisitors` (`{ success, data }` envelope) |
| `/api/v1/analytics/traffic/` | GET | Analytics | `analyticsApi.traffic` (`?days=`; 503 `configured: false` is data) |
| `/api/v1/request-logs/` | GET | System tools | `requestLogsApi.list` (read-only; writes are not routed) |
| `/api/v1/request-logs/{id}/` | GET | System tools | `requestLogsApi.getById` (payload fields permission-gated) |
| `/api/v1/inventory-movements/` | GET | System tools | `inventoryApi.listMovements` (read-only audit trail) |

## 3. Detailed Endpoint Contracts

### Domain: Auth (`src/api/auth.ts`, `src/api/http.ts`)

#### Login
- **Endpoint**: `/api/v1/auth/login/` — `POST` (`skipAuth: true`)
- **Request Body**: `{ credential, password }` (`LoginRequest`); the credential is an email, a username or a phone number.
- **Response Structure**: `{ access, refresh }` — both tokens are stored in `localStorage`, then `GET /api/v1/users/me/` loads the profile.
- **Used By**:
  - `useAdminAuthStore.login` → `/admin/login` (`AdminLoginPage.vue`). The admin route guard in [`src/admin/router/index.ts`](../../src/admin/router/index.ts) requires an authenticated admin.
  - `useAuthStore.login` (storefront) → `/login` (`LoginPage.vue`), which forwards the email as the credential and honours the `?redirect=` query.

#### Register
- **Endpoint**: `/api/v1/auth/register/` — `POST` (`skipAuth: true`)
- **Request Body** (`RegisterRequest`): `{ email, password, confirm_password, first_name, middle_name?, last_name?, phone }`
- **Response Structure**: `RegisterResponse` — `{ message, data: { id, user_id, email, first_name, middle_name, last_name, phone, customer_type, created_at, access, refresh } }`. The response starts the same session a login would, so both tokens are stored immediately.
- **Used By**: `useAuthStore.register` → `/register` (`RegisterPage.vue`).

#### Logout
- **Endpoint**: `/api/v1/auth/logout/` — `POST`
- **Request Body**: `{ refresh: <refresh token> }`
- **Used By**: `useAdminAuthStore.logout` → `AdminHeader.vue`. Tokens and the cached profile are always cleared afterwards, even if the request fails.

#### Token Refresh
- **Endpoint**: `/api/v1/auth/refresh/` — `POST`
- **Request Body**: `{ refresh: <refresh token> }`; **Response**: `{ access }`
- **Used By**: `HttpClient` internally when any request returns `401`. Queued requests are retried with the new token; a failure clears the session and dispatches `auth:logout`.

#### Get / Update Current User
- **Endpoint**: `/api/v1/users/me/` — `GET` (`authApi.getProfile`) and `PATCH` (`authApi.updateProfile`)
- **Request Body** (`UpdateSelfProfileRequest`): `{ first_name?, middle_name?, last_name?, username?, email?, phone? }` — `email`/`phone` are accepted by the backend only while the account has none.
- **Response Structure**: `UserProfile` — `{ id, full_name, first_name, middle_name, last_name, email, username, groups }`. The backend serializer also renders `permissions`, `role` and `is_superadmin` (typed as `AdminUserProfile` in [`src/api/types.ts`](../../src/api/types.ts)):
  - `permissions` — `sorted(user.get_all_permissions())`, a list of `"app_label.codename"` strings (superusers get the whole registry).
  - `role` — the account's role string, or `null`.
  - `is_superadmin` — the backend **renames** `is_superuser` to `is_superadmin` in `to_representation`; there is no `is_superuser` field on the wire.
- **Used By**:
  - Admin: `useAdminAuthStore.fetchProfile` (after login and on session restore; the profile is cached in `localStorage['adminUser']`). Admin privileges are derived from `groups` (`isAdmin` checks `groups.includes(1)`).
  - Storefront: `useAuthStore` (`src/stores/auth.ts`) loads the session profile (`restoreSession` on first protected navigation) and saves profile edits from `/profile` (`ProfilePage.vue`).
- **Permissions seam** ([`src/composables/useAdminPermissions.ts`](../../src/composables/useAdminPermissions.ts)): `can(codename)` resolves (1) `is_superadmin` → allow (Django `ModelBackend.has_perm` parity), (2) the real `permissions` list → membership, **fail-closed** for unknown/typo codenames, (3) a cached profile without the field → the documented admin-group fallback. `ADMIN_PERMISSIONS` maps UI seams to verified backend codenames. Gate actions with `v-if="can(ADMIN_PERMISSIONS.<key>)"` across the admin (reviews, campaigns, products, categories, suppliers, purchases, customers, questions, orders, accounts, attributes, system tools).
- **Change password**: `POST /api/v1/users/me/change-password/` (`usersApi.changePassword` in [`src/api/users.ts`](../../src/api/users.ts)) with `{ old_password, new_password }` — the "Change Password" modal in the Account Actions section of `/profile`, validated client-side and surfaced through `formatApiError`.

#### Password Reset
- **Endpoints**: `/api/v1/auth/password-reset/request/` (`POST` `{ email }`) and `/api/v1/auth/password-reset/confirm/` (`POST` `{ uid, token, new_password, confirm_new_password }`)
- **Response Structure**: a simple message envelope (`{ message? }` or `204`); the uid/token are taken from the emailed reset link.
- **Used By**: `useAuthStore.requestPasswordReset` / `confirmPasswordReset` → `/forgot-password` (`ForgotPasswordPage.vue`: email form → "check your email" state with resend) and `/reset-password` (`ResetPasswordPage.vue`: reads `uid`/`token` from the query — with a `uidb64` fallback for the uid — new + confirm password, a dedicated invalid/expired-link state, and a success state). `LoginPage.vue` links into the flow. Invalid-token detection is heuristic (HTTP 401/403/404/410 or a token/expired-style message); other errors stay inline.

#### Email & phone verification (`src/api/verification.ts`)
- **Endpoints**:
  - `GET /api/v1/auth/email-verification/status/` (`verificationApi.emailStatus`) → `EmailVerificationStatus` — `{ email, is_verified }` (the address on file and whether it is verified).
  - `POST /api/v1/auth/email-verification/request/` (`requestEmailVerification`) — sends the verification mail; `400` when the account has no email or it is already verified, `429` when a request was made in the last 5 minutes.
  - `POST /api/v1/auth/email-verification/confirm/` (`confirmEmailVerification`, **`skipAuth: true`**) — body `{ token }`, the token from the emailed link. **`AllowAny`**: the link is the credential. Answers `200 { message }`; `400 { message }` on an invalid, expired or already used token.
  - `GET /api/v1/auth/phone-verification/status/` (`phoneStatus`) → `PhoneVerificationStatus` — `{ phone, is_verified }`.
  - `POST /api/v1/auth/phone-verification/request/` (`requestPhoneVerification`) — sends a 6-digit SMS code; `400` without a phone or when already verified, `429` on the 2-minute resend and 5-per-hour limits.
  - `POST /api/v1/auth/phone-verification/confirm/` (`confirmPhoneVerification`) — body `{ code }`; `400` on an unknown, expired or locked code.
- **Used By**: `useContactVerification` ([`src/composables/useContactVerification.ts`](../../src/composables/useContactVerification.ts)) drives the verification card on `/profile` (`ProfilePage.vue`) — email status + resend, phone status + code entry — and the promotional-SMS opt-out (see Customers below). `POST .../email-verification/confirm/` completes the emailed link on `/verify-email` (`VerifyEmailPage.vue`): it reads `?token=`, shows verifying / success / invalid-link / retry states, and distinguishes invalid links (`400`) from transient errors by status.

### Domain: Customers (`src/api/customers.ts`)

#### List Customers
- **Endpoint**: `/api/v1/customers/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `ordering`, `customer_type` (`POS` | `FACEBOOK` | `WEBSITE`), `is_active`
- **Response Structure**: `PaginatedResponse<CustomerProfileList>` — `{ count, next, previous, results: [{ id, full_name, email, phone, facebook_profile_url, customer_type, created_at }] }`
- **Used By**: `useCustomerStore.fetchCustomers` (`/admin/customers`), dashboard/report customer summaries; checkout and POS flows also search by email here to resolve an existing customer before creating one.

#### Get Customer
- **Endpoint**: `/api/v1/customers/{id}/` — `GET`
- **Response Structure**: `CustomerProfileDetail` (list fields plus `first_name`, `middle_name`, `last_name`, `notes`, `is_active`, `updated_at`)
- **Used By**: `useCustomerStore.fetchCustomer` → `/admin/customers/:id` (`AdminCustomerDetailPage.vue`)

#### Create / Update / Delete Customer
- **Endpoints**: `/api/v1/customers/` (`POST`), `/api/v1/customers/{id}/` (`PATCH`, `DELETE`)
- **Request Body** (`CustomerCreateRequest`): `{ first_name, last_name?, email?, phone?, customer_type, notes? }`; update sends the changed fields only.
- **Used By**: `useCustomerStore.createCustomer / updateCustomer / removeCustomer` (admin customers pages); the admin POS flow auto-creates a reusable walk-in customer (`customer_type: 'POS'`). The storefront checkout no longer creates customers — the backend checkout uses the signed-in customer's profile.

#### SMS marketing preferences (self-service)
- **Endpoints**: `/api/v1/customers/me/sms-preferences/` — `GET` (`customersApi.getSmsPreferences`) and `PATCH` (`customersApi.updateSmsPreferences`)
- **Response Structure**: `SmsMarketingPreferences` — the signed-in customer's promotional-SMS opt-out flag; the update body is `{ sms_marketing_opt_out: boolean }` (the backend records who changed it and when).
- **Used By**: `useContactVerification` (`src/composables/useContactVerification.ts`) → the promotional-SMS opt-out toggle in the verification card on `/profile` (`ProfilePage.vue`).

### Domain: Categories (`src/api/categories.ts`)

#### List Categories
- **Endpoint**: `/api/v1/categories/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `ordering`, `parent`, `is_active`
- **Response Structure**: `PaginatedResponse<Category>` — `{ id, name, slug, description, parent, created_at, updated_at }`
- **Used By**: `useCategoryStore.fetchCategories` → `/admin/categories` (management table) and category pickers on `/admin/products`, `/admin/purchases` and `/admin/suppliers` (supplier `categories`).

#### Get / Create / Update / Delete Category
- **Endpoints**: `/api/v1/categories/{id}/` (`GET`, `PATCH`, `DELETE`), `/api/v1/categories/` (`POST`)
- **Request Body**: `{ name, slug?, description?, parent? }` (create); partial on update.
- **Used By**: `useCategoryStore` (create/update/remove on `AdminCategoriesPage.vue`).

#### Category tree navigation & price range (`categoriesApi`)
- **Endpoints**:
  - `GET /api/v1/categories/roots/` (`categoriesApi.roots`) — root categories, all pages merged in the service.
  - `GET /api/v1/categories/children/?ids=` / `?slugs=` (`categoriesApi.children`) — direct children of the given categories (at least one selector is required).
  - `GET /api/v1/categories/{id_or_slug}/price-range/` (`categoriesApi.priceRange`) — effective-selling-price bounds of a category and its descendants.
- **Query Parameters** (roots/children): `ids`, `slugs`, `is_menu`.
- **Response Structure**: `CategoryTreeNode[]` — `{ id, slug, name, show_in_menu, has_children }` (bare array or page envelope, normalised in the service); `CategoryPriceRange` — `{ category_id, min_price, max_price }` (both `null` when the category holds no storefront-visible product).
- **Used By**: `useProductStore` (`src/stores/products.ts`) — the storefront catalog's category tree and its price-bounds slider on `/products` (`ProductsPage.vue`).

### Domain: Products (`src/api/products.ts`)

#### List Products
- **Endpoint**: `/api/v1/products/` — `GET`
- **Query Parameters** (`CatalogProductListParams`): `page`, `page_size`, `search`, `categories` (comma-separated category ids — each matches its descendants; the old singular `category` is ignored by the backend), `brands` (comma-separated ids; `0` = no brand), `min_price` / `max_price` (effective-price bounds), `on_sale`, `is_zero`, `is_out_of_stock`, `is_upcoming`, `has_image`, `has_category`, `has_warranty`, `campaign` (campaign slug — the products of a live campaign; upcoming and out-of-stock products are excluded), `attr_<attribute-slug>=<value-slug>,…` (OR within one attribute, AND across attributes), plus `ordering`.
- **Response Structure**: `CatalogPageResponse<ProductList>` (the `PaginatedResponse` shape plus optional `total_pages` / `current_page`) — `{ id, name, category (category name string), current_selling_price (the regular price) }` plus the catalog fields the storefront consumes: `slug`, `description` / `short_description`, `brand`, `categories[]` (embedded refs), `images[]` / `default_image`, `price` / `effective_price` (what the customer pays), `discount_percent`, `discount_ends_at`, `is_on_sale`, `is_out_of_stock`, `is_upcoming`, `warranty`, and the embedded review roll-up `average_rating` / `total_reviews`. The rich fields are declared optional in `src/api/types.ts` so slim payloads still map.
- **Used By**:
  - Storefront: `useProductStore` (products) loads **all pages** (page size 100) and maps them via `mapApiProduct` into storefront view models: real images (`default_image`/`images`; the placeholder only when the product has none), description, the backend `slug`, brand and warranty; `price` is the effective price the customer pays and `originalPrice` is the regular price **while a discount applies** (with `discountPercent`/`discountEndsAt`, so `PriceDisplay` shows the discount on cards and the detail page); stock is summed from variants and the `is_out_of_stock`/`is_upcoming` flags are respected (unavailable products are marked and cannot be added). Consumed by `/` (`HomePage.vue`), `/products` (`ProductsPage.vue`), `/products/:id` (`ProductDetailPage.vue`).
  - Admin: `useAdminProductStore` (`/admin/products`), `useInventoryStore` (stock roll-ups on dashboard, orders, reports and product detail), `usePurchaseStore` (product picker for purchase items).

#### Get / Create / Update / Delete Product
- **Endpoints**: `/api/v1/products/{id}/` (`GET`, `PATCH`, `DELETE`), `/api/v1/products/` (`POST`)
- **Request Body** (`ProductCreateRequest`): `{ name, category?, current_selling_price, variants?: [{ sku, color?, size? }] }`; update sends changed fields (`ProductUpdateRequest`).
- **Response Structure** (`ProductCreateUpdateResponse`): `{ id, name, category, current_selling_price, variants: [{ id, sku, color, size }] }`. Detail (`ProductDetail`) adds `price_histories: [{ price, changed_at, changed_by }]`, `is_active`, `created_at`, `updated_at`.
- **Used By**: `useAdminProductStore` on `/admin/products`; `useProductStore.fetchProductById` for the storefront product page.

#### List Brands
- **Endpoint**: `/api/v1/brands/` — `GET` (`brandsApi.list` in [`src/api/products.ts`](../../src/api/products.ts))
- **Query Parameters**: `page`, `page_size`, `search`, `ordering`
- **Response Structure**: `PaginatedResponse<ProductBrandRef>` — `{ id, name }` rows.
- **Used By**: the brand picker of the campaign selection editor on `/admin/campaigns`.

#### Attribute facets
- **Endpoint**: `/api/v1/products/attribute-facets/` — `GET` (`productsApi.attributeFacets`)
- **Query Parameters**: the same `CatalogProductListParams` as the products list (`search`/`categories`/`brands`/flags/price/on-sale and the `attr_<slug>` selections).
- **Response Structure**: unpaginated `AttributeFacet[]` — `{ id, name, slug, group, unit, values: [{ id, value, slug, count, selected }] }`; counts are disjunctive (what selecting the value would add).
- **Used By**: `useProductStore` (loaded beside the product page) → the attribute filter panel on `/products` (`ProductsPage.vue`). Managed by the Attributes admin below.

### Domain: Product Variants (`src/api/products.ts`, `productVariantsApi`)

#### List / Create / Update / Delete Variants
- **Endpoints**: `/api/v1/product-variants/` (`GET`, `POST`), `/api/v1/product-variants/{id}/` (`PATCH`, `DELETE`)
- **Query Parameters** (list): `page`, `page_size`, `search`, `product` (product id)
- **Response Structure**: `ProductVariantList` — `{ id, product (product name string), sku, color, size, current_stock }`
- **Used By**:
  - Storefront: `useProductStore` loads variants per product; `useProductVariants` (`src/composables/useProductVariants.ts`) drives the color/size/quantity picker on `ProductDetailPage.vue`.
  - Admin: `useAdminProductStore` (variant CRUD), `useInventoryStore` (stock per variant), `usePurchaseStore` (variant picker; purchase items reference `product_variant_id`).

### Domain: Reviews (`src/api/reviews.ts`)

#### Product Reviews (list)
- **Endpoint**: `/api/v1/products/{id}/reviews/` — `GET`
- **Query Parameters**: `page`, `page_size`
- **Response Structure**: `PaginatedResponse<ProductReview>` — `{ id, rating, title, body, status (1 Pending / 2 Approved / 3 Rejected), status_label, is_verified_purchase, created_at, created_by: { id, full_name } }`. Public read: approved reviews plus the caller's own pending one (the session is sent when signed in).

#### Review Summary
- **Endpoint**: `/api/v1/products/{id}/review-summary/` — `GET` (public)
- **Response Structure**: `{ average_rating, total_reviews }` (approved reviews only). The product payload carries no rating fields, so this is the source for rating displays.
- **Used By**: `ProductReviews.vue` on `/products/:id`, and the **product-card ratings** via a cached loader — `getSummaryCached`/`seedSummaryCache` in `src/api/reviews.ts` behind `src/composables/useRatingSummary.ts`: one request per product id per session with in-flight dedupe; cards show stars + count only when known (embedded payload fields are preferred if the backend ever provides them) and no star row otherwise.

#### Review Eligibility
- **Endpoint**: `/api/v1/products/{id}/review-eligibility/` — `GET` (authenticated)
- **Response Structure**: `{ can_review, reason: 'NOT_PURCHASED' | 'ALREADY_REVIEWED' | null }` — only a customer with an order of the product (not cancelled or returned) may review it, once.

#### Create Review
- **Endpoint**: `/api/v1/reviews/` — `POST` (authenticated)
- **Request Body**: `{ product, rating (1-5), title, body }`
- **Behaviour**: created **Pending** — public only after moderation. `400` when the customer has not purchased the product or already reviewed it; field errors arrive as `{ errors: { rating|title|body: [...] } }`.
- **Used By**: `useReviewStore` (via `src/stores/reviews.ts`) and `src/components/product/ProductReviews.vue` on `/products/:id` — the summary block, the review list (load-more), and the write-a-review form which is rendered only when `can_review` (the reason is shown otherwise, guests are pointed to sign-in).

#### Admin moderation
- **Endpoints**: `/api/v1/reviews/` (`GET`), `/api/v1/reviews/{id}/` (`GET`), `/api/v1/reviews/{id}/approve/` and `/api/v1/reviews/{id}/reject/` (`POST`)
- **Query Parameters** (list): `page`, `page_size`, `search` (title, body, customer name), `status` (1 Pending, 2 Approved, 3 Rejected), `rating`, `product`
- **Response Structure**: `AdminReview` — the storefront fields plus `product { id, name, slug }`, `reviewer { id, full_name, email, username }`, `approved_at`, `approved_by { id, full_name }`, `updated_at`. Soft-deleted rows are excluded; the actions answer `200 { detail }`.
- **Behaviour**: approving a rejected review is refused (`400`) when the customer has a newer active review; a rejected review lets the customer submit a new one. There is no delete.
- **Used By**: `useAdminReviewStore` (`src/stores/admin/reviewStore.ts`) → `/admin/reviews` (`AdminReviewsPage.vue`): status/rating/search filters, review table and detail modal, confirmed Approve/Reject actions.

### Domain: Product Questions (`src/api/questions.ts`)

#### Product Questions (list)
- **Endpoint**: `/api/v1/products/{id}/questions/` — `GET`
- **Query Parameters**: `page`, `page_size`
- **Response Structure**: `PaginatedResponse<ProductQuestion>` — `{ id, question, answer, asker_name, source ('CUSTOMER' | 'STAFF'), status ('PUBLISHED' | 'PENDING' | 'HIDDEN'), created_at, answered_at }`. Public read: published questions plus the asker's own pending ones.

#### Ask a Question
- **Endpoint**: `/api/v1/products/{id}/questions/` — `POST` (no auth required)
- **Request Body**: signed in — `{ question }`; guest — `{ question, name, email?, phone? }` with at least one of `email`/`phone`.
- **Behaviour**: created **Pending**; public only once staff answer it. Field errors arrive as `{ errors: { question|name|email|phone|contact: [...] } }`. Rate limited — `429` after 5/hour per guest, 20/hour per signed-in user.
- **Used By**: `useQuestionStore` (via `src/stores/questions.ts`) and `src/components/product/ProductQuestions.vue` on `/products/:id` — the Q&A list (load-more, pending badge) and the ask form (guest contact fields shown only when signed out).

#### Admin moderation
- **Endpoints**: `/api/v1/product-questions/` (`GET`, `POST` staff FAQ), `/api/v1/product-questions/{id}/` (`GET`, `PATCH`, `DELETE`), `.../{id}/answer/`, `.../{id}/publish/`, `.../{id}/hide/` (`POST`)
- **Query Parameters** (list): `page`, `page_size`, `search` (question, answer, asker name, contact email/phone, product name), `status` (`PENDING`/`PUBLISHED`/`HIDDEN`), `source` (`CUSTOMER`/`STAFF`), `product`
- **Response Structure**: `AdminProductQuestion` — `product`, `question`, `answer`, `status`, `source`, `display_order`, `asker_name`, `asked_by`, `contact_email`, `contact_phone`, `answered_by`, `answered_at`, `created_at`, `updated_at`
- **Behaviour**: `answer` saves the answer **and** publishes; `publish` needs an answer (`400` otherwise); `PATCH` cannot clear a published question's answer; `DELETE` is a soft delete (`204`). Staff FAQs (`POST` `{ product, question, answer, display_order? }`) are published at once.
- **Used By**: `useAdminQuestionStore` (`src/stores/admin/questionStore.ts`) → `/admin/product-questions` (`AdminProductQuestionsPage.vue`): status/source/search filters, table, Answer modal (also edits an existing answer), confirmed Publish/Hide/Delete, and the Add FAQ form with a product picker.

### Domain: Campaigns (`src/api/campaigns.ts`)

The campaign **phase** (`DRAFT`/`SCHEDULED`/`LIVE`/`ENDED`/`CANCELLED`) always comes from the backend clock — the frontend never computes it.

#### Public (storefront)
- **Endpoints**: `/api/v1/campaigns/public/live/` (`GET`, live campaigns for the home strip/footer) and `/api/v1/campaigns/public/{slug}/` (`GET`, landing data incl. `ends_at` and `server_time`).
- **Behaviour**: `404` before the start and after the end/cancel of a campaign. The landing countdown is anchored to `server_time`; when it expires the page re-fetches and lets the backend 404 flip it to the not-available state. A campaign's products come from the **products list** with the `campaign=<slug>` filter (see Products below).
- **Used By**: `src/stores/campaigns.ts` → `src/components/campaign/CampaignStrip.vue` on `/` (renders nothing when there are no live campaigns) and `/campaign/:slug` (`CampaignPage.vue`).

#### Staff: list, detail, create, edit, delete
- **Endpoints**: `/api/v1/campaigns/` (`GET` list with `page`, `page_size`, `search`, `phase`, `state`, `ordering`; `POST` — always creates a **draft**, publishing is its own action), `/api/v1/campaigns/{id}/` (`GET`; `PATCH` only; `DELETE` deletes a **draft** only — a published campaign is cancelled instead).
- **PATCH restrictions**: a **live** campaign accepts only `name`, `description`, `note`, `banners`, `cms_page`, `end_at`. The response is the detail plus `left_out` (products kept out by another campaign); a refused date change is a `400` whose `errors.conflicts` lists the clashing products.
- **Selection**: a campaign's product selection is edited through the create/update payload (selection kinds incl. `BRAND`, for which the picker loads `GET /api/v1/brands/`).

#### Staff actions
- **Endpoints**: `.../{id}/preview/` (`POST`, no changes → `{ matched_count, discounted_count, skipped: [{ product_id, product_name, reason, campaign_name? }], dates_checked }`), `.../{id}/publish/` (`POST` `{ start_now }`), `.../{id}/refresh-products/` (`POST`, re-resolves the stored product list; scheduled or live only), `.../{id}/cancel/` (`POST`, ends a scheduled/live campaign now), `.../{id}/clone/` (`POST`, a new draft with the same rule/selection/links, no dates).
- **Used By**: `useAdminCampaignStore` ([`src/stores/admin/campaignStore.ts`](../../src/stores/admin/campaignStore.ts)) → `/admin/campaigns` (`AdminCampaignsPage.vue` with `CampaignFormModal.vue` enforcing the live-edit whitelist and `CampaignPreviewModal.vue` showing matched/skipped/`left_out`). The former mock campaign store is deleted.

### Domain: Suppliers (`src/api/suppliers.ts`)

#### List Suppliers
- **Endpoint**: `/api/v1/suppliers/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `ordering`, `payment_type` (`COD` | `CREDIT` | `PREPAID`), `category` (repeated category ids)
- **Response Structure**: `PaginatedResponse<SupplierList>` — `{ id, name, contact_person, phone, email, payment_type, credit_days, categories: string[] }`
- **Used By**: `useSupplierStore.fetchSuppliers` → `/admin/suppliers` and the supplier picker on `/admin/purchases`.

#### Get / Create / Update / Delete Supplier
- **Endpoints**: `/api/v1/suppliers/{id}/` (`GET`, `PATCH`, `DELETE`), `/api/v1/suppliers/` (`POST`)
- **Request Body** (`SupplierCreateRequest`): `{ name, contact_person?, phone?, email?, address?, notes?, payment_type, credit_days?, categories? }`
- **Response Structure**: `SupplierDetail` adds `address`, `notes`, `is_active`, `created_at`, `updated_at`.
- **Used By**: `useSupplierStore` (`SupplierFormModal.vue` on `/admin/suppliers`).

### Domain: Purchases (`src/api/purchases.ts`)

#### List Purchases
- **Endpoint**: `/api/v1/purchases/` — `GET`
- **Query Parameters**: `page`, `page_size`, `supplier` (id), `status` (`DRAFT` | `CONFIRMED` | `CANCELLED`), `purchase_date_min`, `purchase_date_max`
- **Response Structure**: `PaginatedResponse<PurchaseList>` — `{ id, supplier, account?, account_id?, purchase_date, invoice_number, status, total_amount }`
- **Used By**: `usePurchaseStore.fetchPurchases` → `/admin/purchases` (`AdminPurchasesPage.vue`)

#### Get / Create / Update / Delete Purchase
- **Endpoints**: `/api/v1/purchases/{id}/` (`GET`, `PATCH`, `DELETE`), `/api/v1/purchases/` (`POST`)
- **Request Body** (`PurchaseCreateRequest`): `{ supplier, account_id, purchase_date, invoice_number?, discount_amount?, tax_amount?, notes?, items: [{ product_variant_id, quantity, unit_cost }] }`
- **Response Structure**: `PurchaseDetail` adds `items[]`, `subtotal_amount`, `discount_amount`, `tax_amount`, `total_amount`, `notes`, `is_active`.
- **Used By**: `usePurchaseStore` (purchase form on `/admin/purchases`; supplier picker from `suppliersApi`, item pickers from `productsApi`/`productVariantsApi`, account picker from `accountsApi`).

#### Confirm / Cancel Purchase
- **Endpoints**: `/api/v1/purchases/{id}/confirm/` and `/api/v1/purchases/{id}/cancel/` — `POST`
- **Used By**: `usePurchaseStore.confirmPurchase / cancelPurchase` (status transitions on `/admin/purchases`).

### Domain: Cart (`src/api/cart.ts`)

The server cart is **auth-gated** (anonymous calls return `401`) and **product-level**: a line is `{ id, quantity, product }`, and `POST` takes `{ product, quantity }`. There is no variant dimension — color/size selection is kept on the storefront line as display info only. The list endpoint may answer with a bare array, `{ results }` or `{ items }`; the service normalises all three.

#### List Cart Items
- **Endpoint**: `/api/v1/cart/items/` — `GET`
- **Response Structure**: `CartItemResponse[]` — `{ id (cart line id), quantity, product: CartProductRef }` where `CartProductRef` carries at least `id`, `name`, `current_selling_price`/`price` and an image field (`default_image`, `images[]` or `image`).
- **Used By**: `useCartStore.loadCart` (on sign-in) and the id-reconciliation after an add that returns no line id.

#### Add to Cart
- **Endpoint**: `/api/v1/cart/items/` — `POST`
- **Request Body**: `{ product: <product id>, quantity }`. Re-adding the same product merges into the existing line (the cart model is one line per product).
- **Used By**: `useCartStore` when a signed-in customer adds a product (`ProductCard.vue`, `ProductDetailPage.vue`) and when the guest cart merges into the account cart on sign-in.

#### Update / Remove Cart Item
- **Endpoints**: `/api/v1/cart/items/{id}/` — `PATCH` (`{ quantity }`) and `DELETE`
- **Used By**: `useCartStore.updateQuantity` / `removeItem` / `clearCart` on `CartPage.vue` and `CheckoutPage.vue`. Mutations are optimistic locally and serialised per line; a failed sync reconciles from `GET /api/v1/cart/items/` instead of guessing.

#### Behaviour notes
- Guests keep a **local** cart (`src/stores/cart.ts`); on sign-in it merges into the server cart and the server state becomes the source of truth. On sign-out (and on `auth:logout`) the cart clears.
- Cart lines survive reloads only for signed-in customers.
- The variant selection (color/size) carried in the storefront line is display-only and is preserved across a guest merge for the current session, but it is not persisted server-side.

### Domain: Checkout (`src/api/checkout.ts`)

The checkout flow runs entirely against the **server cart** — the request carries only addresses and a shipping method. Payment is Cash on Delivery.

#### Validate Checkout
- **Endpoint**: `/api/v1/checkout/validate/` — `POST`
- **Request Body** (`CheckoutValidatePayload`): `{ shipping_address_id, shipping_method_id, billing_address_id? }` (`billing_address_id` omitted/`null` = same as shipping)
- **Response Structure**: `CheckoutValidateResponse` — `{ is_valid, cart: { id, items: [{ id, product_id, product_name, quantity, unit_price, line_total }] }, pricing: { subtotal, shipping_charge, discount_total, tax_total, grand_total }, shipping: { address_id, method_id, method_name, method_code, zone_name, zone_code, base_charge, is_free_shipping, free_shipping_threshold }, errors: string[] }`. Always `200`, even when `is_valid` is `false`. Creates nothing.
- **Used By**: `useCheckoutStore.validate` on `/checkout` — run whenever the delivery address or method changes and once more just before confirming.

#### Confirm Order
- **Endpoint**: `/api/v1/checkout/confirm/` — `POST`
- **Request Body** (`CheckoutConfirmPayload`): `{ shipping_address_id, shipping_method_id, billing_address_id?, idempotency_key, notes? }`
- **Headers**: `Idempotency-Key` (the same value as `idempotency_key`)
- **Response Structure**: `OrderDetailResponse` (the created — or replayed — order; a replay may return an already cancelled order)
- **Used By**: `useCheckoutStore.placeOrder` → `/checkout` (`CheckoutPage.vue`). One key is generated per checkout attempt (`crypto.randomUUID` with fallback), **reused across retries** (so a double click or timeout retry cannot create a second order) and cleared only after success. On success the local cart is cleared with `clearLocal()` since the backend empties the server cart.

### Domain: Customer Orders (`src/api/orders.ts`)

#### List Own Orders
- **Endpoint**: `/api/v1/orders/` — `GET`
- **Response Structure**: plain unpaginated `OrderSummaryResponse[]` (or `{ results }`) — `{ id, invoice_number, status, payment_status, total_amount, item_count, created_at, sale_date, channel, customer }`. Summary rows carry **no items**; the list pages show `item_count`.
- **Status values**: `PENDING`, `CONFIRMED`, `PROCESSING`, `PACKAGED`, `SHIPPED`, `OUT_OF_DELIVERY`, `DELIVERED`, `RETURNED`, `CANCELLED`; `payment_status` is `UNPAID` or `COLLECTED`.
- **Used By**: `useOrderStore.fetchOrders` → `/orders` (`OrdersPage.vue`). Only the signed-in customer's own orders are returned.

#### Get Own Order
- **Endpoint**: `/api/v1/orders/{id}/` — `GET`
- **Response Structure**: `OrderDetailResponse` — summary fields plus `items[]` (`{ id, product_variant: { id, sku, name, product }, product_name, product_slug, product_image, quantity, unit_price, original_unit_price, campaign_name, line_total }`), grouped `pricing` (`{ subtotal, shipping_charge, discount_total, tax_total, grand_total }`; flat `*_amount` fields are accepted as a fallback), structured `shipping_address` / `billing_address`, `shipping_method`, `notes`, `tracking_number`, `status_label`.
- **Used By**: `useOrderStore.fetchOrderById` → `/orders/:id` and `/invoice/:orderId`. The variant name ("Red / L") is split into the color/size display fields.

#### Cancel Order
- **Endpoint**: `/api/v1/orders/{id}/cancel/` — `POST` (no body)
- **Response Structure**: `{ id, status, message }` (short acknowledgement; the store refetches the order for its full state)
- **Used By**: `useOrderStore.cancelOrder` — the "Cancel Order" button on `/orders/:id`, shown only for `PENDING` orders.

#### Order Invoice (PDF)
- **Endpoint**: `/api/v1/orders/{id}/invoice/` — `GET`
- **Response**: `application/pdf`, downloaded through `HttpClient.getBlob` (which parses `Content-Disposition` for the filename)
- **Used By**: `useOrderStore.downloadInvoice` — "Download PDF" on `/orders/:id` and `/invoice/:orderId`.

#### Public order tracking
- **Endpoint**: `/api/v1/sales/track/{invoice_number}/` — `GET` (`ordersApi.trackOrderByInvoice`, `skipAuth: true`)
- **Response Structure**: `TrackedOrder` — whitelisted fields only: `{ invoice_number, sale_date, created_at, status, status_label, subtotal_amount, discount_amount, tax_amount, shipping_amount, total_amount, shipping_method_snapshot ({ name, code } | string | null), items: [{ product_name, variant_name, sku, quantity, unit_price, line_total }] }`. Unknown or inactive invoices answer `404`.
- **Used By**: `/track-order` (`TrackOrderPage.vue`) — a guest-accessible invoice-number lookup, calling the API directly (no store).

### Domain: Customer Addresses (`src/api/customerAddresses.ts`)

#### List / Create / Update Addresses
- **Endpoints**: `/api/v1/customer-addresses/` (`GET`, `POST`), `/api/v1/customer-addresses/{id}/` (`PATCH`)
- **Query Parameters** (list): none required; the response is paginated or a bare array and is normalised in the service.
- **Request Body** (`CustomerAddressCreateRequest`): `{ address_type ('SHIPPING' | 'BILLING'), first_name, last_name, company?, address_1, address_2?, city, state, postcode, country, phone, shipping_zone? }` — `shipping_zone` is the delivery area (shipping zone id) and must be active. Update accepts any subset.
- **Response Structure**: `CustomerAddress` — the payload fields plus `id`, `shipping_zone_name`, `shipping_zone_code`, `created_at`. There is **no DELETE** route: addresses are updated, not removed (the profile says so in its UI).
- **Used By**: `useAddressStore` (`src/stores/addresses.ts`), shared by the checkout flow and the profile:
  - `/checkout` (`CheckoutPage.vue` via `useCheckoutStore`): the saved-address picker (SHIPPING/BILLING split) and creating a delivery address.
  - `/profile` (`ProfilePage.vue`): the "Saved Addresses" section — list, create and **edit** (the `PATCH` above).
  - The create/edit form is one shared component, `src/components/account/AddressForm.vue`.

### Domain: Shipping options (`src/api/shipping.ts`)

#### Delivery Options for an Address
- **Endpoint**: `/api/v1/shipping/options/?address_id=` — `GET`
- **Response Structure**: `ShippingOptionsResponse` — `{ zone: { id, name, code }, cart_subtotal, options: [{ shipping_method_id, shipping_method_name, shipping_method_code, base_charge, shipping_charge, is_free_shipping, free_shipping_threshold, zone_name, zone_code }] }`
- **Used By**: `useCheckoutStore.loadShippingOptions` — the delivery method radios on `/checkout` (charges come from the backend, the first option is preselected).

#### Available Delivery Areas
- **Endpoint**: `/api/v1/shipping/zones/available/` — `GET`
- **Response Structure**: `AvailableShippingZone[]` — `{ id, name, code, description, is_default, display_order }`
- **Used By**: `useAddressStore.fetchZones` — the "Delivery Area" select of the shared `AddressForm` (profile and checkout).

### Domain: Sales (`src/api/sales.ts`)

The sales endpoints are the **admin** order model (`/admin/orders`, `/admin/order-management`). The storefront order flow uses the Checkout and Customer Orders domains above.

#### Get Sale Channels
- **Endpoint**: `/api/v1/sales/channels/` — `GET`
- **Response Structure**: `SaleChannelsResponse` — `{ default, channels: [{ value, label }] }`
- **Used By**: `AdminOrdersPage.vue` **directly** (the channel selector when creating a POS order).

#### Get Order Statuses
- **Endpoint**: `/api/v1/sales/statuses/` — `GET`
- **Response Structure**: `SaleStatusesResponse` — `{ default, statuses: [{ value, label }], transitions: Record<status, status[]> }`
- **Used By**: `useAdminOrderStore.fetchStatusMetadata` (drives allowed status transitions in the admin order UI). On failure the store falls back to a built-in `PENDING → PROCESSING/…` transition table (`fallbackStatuses`).

#### List Sales
- **Endpoint**: `/api/v1/sales/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `status`, `customer` (id), `start_date`, `end_date`, `ordering`
- **Response Structure**: `PaginatedResponse<SaleList>` — `{ id, customer, payment_method?, account?, sale_date, invoice_number, status, total_amount, accounting_transaction?, return_transaction?, channel?, … }`. `customer`/`account`/`payment_method` may arrive as either an object or an id.
- **Used By**: `useAdminOrderStore.fetchOrders` (page size 100) → `/admin/orders`, `/admin/order-management`, dashboard and reports, normalized into UI order models via `normalizeSaleOrder`.

#### Get Sale Detail
- **Endpoint**: `/api/v1/sales/{id}/` — `GET`
- **Response Structure**: `SaleDetail` — list fields plus `items[]` (`{ id, product_variant, quantity, unit_price, line_total }`), `subtotal_amount`, `discount_amount`, `tax_amount`, `total_amount`, `notes`, `shipping_address`, `shipping_amount`, `tracking_number`, `customer_name`, `customer_email`, `customer_phone`, `created_at`, `updated_at`.
- **Used By**: `useAdminOrderStore.fetchOrder` → `/admin/orders/:id`.

#### Create Sale
- **Endpoint**: `/api/v1/sales/` — `POST`
- **Request Body** (`SaleCreateRequest`): `{ customer, payment_method_id?, account_id?, sale_date, invoice_number?, channel?, discount_amount?, tax_amount?, notes?, items: [{ product_variant_id, quantity, unit_price, line_total }] }`
- **Used By**: Admin POS flow (`useAdminOrderStore.addOrder` on `/admin/orders` and `/admin/order-management`): resolves the customer (email lookup or the cached walk-in customer), sends the configured `payment_method_id` / `account_id`. (The storefront uses `POST /api/v1/checkout/confirm/` instead.)

#### Update / Replace / Delete Sale
- **Endpoints**: `/api/v1/sales/{id}/` (`PATCH` = `salesApi.update`, `PUT` = `salesApi.replace`, `DELETE` = `salesApi.delete`)
- **Request Body** (`SaleUpdateRequest`): any of `{ customer, payment_method_id, account_id, sale_date, invoice_number, channel, status, discount_amount, tax_amount, notes, items }`
- **Used By**: `useAdminOrderStore.updateOrderStatus` (status-only `PATCH` with `{ status }`), `updateOrderDetails` (payment method, account, notes edits), `deleteOrder`. Local-only fallback orders (`isLocalOnly`) are never sent to the API. `salesApi.replace` (PUT) is defined but unused.

### Domain: Payment Methods (`src/api/paymentMethods.ts`)

#### List Payment Methods
- **Endpoint**: `/api/v1/payment-methods/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `ordering`, `is_active`, `allow_account_override`
- **Response Structure**: `PaginatedResponse<PaymentMethodListItem>` (`SalePaymentMethod`) — `{ id, code, name, description, is_active, sort_order, allow_account_override, default_account_id, default_account }`
- **Used By**:
  - `useAdminOrderStore.fetchPaymentMethods` (all active methods, `ordering: 'sort_order'`, paged) → the payment method selector on the admin order create/edit forms.
  - `usePaymentMethodStore.fetchPaymentMethods` → the payment methods panel on `/admin/accounts` (`AdminAccountsPage.vue`).

#### Get / Create / Update / Delete Payment Method
- **Endpoints**: `/api/v1/payment-methods/{id}/` (`GET`, `PATCH`, `DELETE`), `/api/v1/payment-methods/` (`POST`)
- **Request Body** (`PaymentMethodCreateUpdateRequest`): `{ code, name, description?, is_active?, sort_order?, allow_account_override?, default_account_id? }`
- **Used By**: `usePaymentMethodStore` (CRUD on `/admin/accounts`).

### Domain: Chart of Accounts (`src/api/accounts.ts`)

#### List Accounts
- **Endpoint**: `/api/v1/chart-of-accounts/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `ordering`, `parent`, `is_active`, `account_type` (`ASSET` | `LIABILITY` | `EQUITY` | `REVENUE` | `EXPENSE`)
- **Response Structure**: `PaginatedResponse<ChartOfAccountList>` — `{ id, code, name, account_type, parent, is_active }`
- **Used By**: `useAccountStore` — the chart-of-accounts table on `/admin/accounts`, the account picker on `/admin/purchases` (`account_id`) and on admin sale forms when the payment method allows an account override.

#### Get / Create / Update / Delete Account
- **Endpoints**: `/api/v1/chart-of-accounts/{id}/` (`GET`, `PATCH`, `DELETE`), `/api/v1/chart-of-accounts/` (`POST`)
- **Request Body**: create `ChartOfAccountCreateRequest` — `{ code?, name, account_type, description?, parent?, is_active?, opening_balance?, opening_date?, opening_contra_account_id? }`; update `ChartOfAccountUpdateRequest` (no opening fields).
- **Response Structure**: `ChartOfAccountDetail` adds `description`, opening balance fields and `opening_transaction`, plus audit fields.
- **Used By**: `useAccountStore` (account form/detail on `/admin/accounts`; account info on `/admin/orders/:id`, dashboard and reports).

### Domain: Accounting Transactions (`src/api/transactions.ts`)

#### List / Get / Create / Update / Delete Transactions
- **Endpoints**: `/api/v1/transactions/` (`GET`, `POST`), `/api/v1/transactions/{id}/` (`GET`, `PATCH`, `DELETE`)
- **Query Parameters** (list): `page`, `page_size`, `search`, `ordering`, `status` (`DRAFT` | `POSTED`), `account` (id), `transaction_date_min`, `transaction_date_max`
- **Request Body** (`AccountingTransactionCreateRequest`): `{ transaction_date, reference?, description?, lines: [{ account_id, description?, debit_amount?, credit_amount? }] }` (update sends changed fields)
- **Response Structure**: `AccountingTransactionDetail` — `{ id, transaction_no, transaction_date, transaction_type?, reference, description, status, total_debit, total_credit, primary_debit_account, primary_credit_account, lines[] ({ id, account, description, debit_amount, credit_amount }), … }`
- **Used By**: `useAccountStore` (transactions workspace on `/admin/accounts`), and linked-transaction info (`accounting_transaction`, `return_transaction`) shown on admin order views.

#### Post Transaction
- **Endpoint**: `/api/v1/transactions/{id}/post/` — `POST`
- **Request Body** (`AccountingTransactionPostRequest`): `{ transaction_date, reference?, description? }`
- **Used By**: `useAccountStore.postTransaction` (finalize a draft entry on `/admin/accounts`).

#### Transaction Statuses / Types
- **Endpoints**: `/api/v1/transactions/statuses/` and `/api/v1/transactions/types/` — `GET`
- **Response Structure**: `TransactionStatusListResponse` — `{ default, statuses: [{ value, label }] }`; `TransactionTypeListResponse` — `{ default, types: [{ value, label }] }`
- **Used By**: `useAccountStore.fetchStatuses` (status filter) and `useTransactionTypesStore.fetchTypes` (type dropdown) on `/admin/accounts`.

### Domain: Product Images (`src/api/productImages.ts`)

The admin product gallery (`/admin/products/:id`). Multipart writes go through `http.postForm`; the list payloads are tolerant of a bare array or `{ results }`.

#### Gallery
- **Endpoints**: `GET /api/v1/products/{id}/product-images/` (`productImagesApi.listForProduct`, the gallery load), `GET /api/v1/product-images/` (`list`, `?products=`/`?is_high_resolution=`/`?is_ratio_mismatch=`), `GET /api/v1/product-images/summary/` (`summary`), `GET /api/v1/product-images/{id}/` (`getById`) — the last three are typed and defined; the gallery loads per product today.
- **Response Structure**: `ProductImageList` / `ProductImageDetail` rows (image URLs, `is_default`, `display_order` (0-based), resolution fields).

#### Gallery mutations
- **Endpoints**:
  - `POST /api/v1/product-images/` (`upload`, multipart: product, image, alt text…) and `POST /api/v1/product-images/bulk-upload/` (`bulkUpload`, multipart).
  - `PATCH /api/v1/product-images/{id}/` (`update`), `DELETE /api/v1/product-images/{id}/` (`remove`).
  - `POST .../{id}/set-default/` (`setDefault`), `POST .../{id}/reorder/` (`reorder` with `{ display_order }`, the **0-based** destination index), `POST .../{id}/replace-image/` (`replaceImage`, multipart).
- **Used By**: `useAdminProductStore` + `useAdminImageStore` ([`src/stores/admin/productImageStore.ts`](../../src/stores/admin/productImageStore.ts)) on `/admin/products/:id` (`AdminProductDetailPage.vue`): upload, bulk upload, replace, set default, reorder, per-image optimize (`optimize`), delete. Permission gating mirrors the backend codenames (`add_productimage` for uploads, `change_productimage` for the rest).

#### Image maintenance (system tools)
- **Endpoints**:
  - `POST /api/v1/product-images/bulk-optimize/?ids=` (`bulkOptimize`, synchronous, max 100 ids) — **permission quirk**: not in the viewset's `custom_permissions`, so the backend enforces `add_productimage` on it (and on single `.../{id}/optimize/`).
  - `POST /api/v1/product-images/bulk-optimize/async/` + `GET .../bulk-optimize/status/?run_id=` (`bulkOptimizeAsync` / `bulkOptimizeStatus`, defined; no caller yet).
  - `POST /api/v1/product-images/recalculate-resolution/` (`recalculateResolution`, a `202` background run) + `GET .../recalculate-resolution/status/?run_id=` (`recalculateResolutionStatus`, polled to completion) — enforces `change_productimage`.
- **Used By**: `useAdminImageMaintenanceStore` ([`src/stores/admin/systemStore.ts`](../../src/stores/admin/systemStore.ts)) → `src/components/admin/ImageMaintenanceActions.vue` mounted in `AdminProductDetailPage.vue` ("Optimize Selected" runs `bulkOptimize`; "Recalculate Resolutions" runs the 202 run with bounded status polling and counts feedback). `useAdminImageStore.bulkOptimize` exposes the same sync action separately.

### Domain: Banners & Placements (`src/api/banners.ts`)

Campaign/display banners and their placements. There is **no banners admin page** — creation happens inline in the campaign banner picker.

#### Storefront display (issues #117/#119)
- **Endpoints**: `GET /api/v1/banners/?placement=<id>&is_active=true` (`bannersApi.listPublic` — publicly readable; the service unwraps either a bare array or the `{count, total_pages, current_page, next, previous, results}` envelope) and `GET /api/v1/banners/{id}/` per linked id (`bannersApi.listDisplayByIds`, which resolves a campaign's `banner_ids` in link order and **drops** an id that no longer resolves instead of failing).
- **Response Structure**: `BannerDisplay` — `{ id, title, subtitle, image, mobile_image, cta_text, cta_url, display_order, is_active?, start_at?, end_at?, placement? }`. The window fields are optional because a slim public serializer may omit them; a missing flag means "active" and a missing date "unbounded".
- **Client-side time-window filtering**: placement-level `is_active` is applied by listing active placements; banner-level `is_active`/`start_at`/`end_at` are checked against the wall clock in the strip (there is no `server_time` on these endpoints) — redundant if the backend filters too.
- **Used By**:
  - Home hero strip: `src/components/home/HomeBannerStrip.vue` on `/` resolves the home placement via `GET /api/v1/placements/?is_active=true` (preferred code `home-hero`, else the first active placement naming the home page), loads that placement's banners with `listPublic`, sorts by `display_order`, and renders nothing when empty (via `src/components/home/BannerCard.vue`).
  - Campaign landing: `useCampaignStore.fetchCampaign` ([`src/stores/campaigns.ts`](../../src/stores/campaigns.ts)) loads `banners` in parallel with the products via `listDisplayByIds`; `src/components/campaign/CampaignBannerStrip.vue` renders them on `/campaign/:slug`. A banner problem is decorative-only and never flips the page to its error state.

#### Staff management (picker only)
- **Endpoints**: `GET /api/v1/banners/available/` (`available` — the unlinked banners the picker offers), `POST /api/v1/banners/` (`create`, multipart via `postForm`; `placement` and `image` required), `POST /api/v1/placements/` (`create`, inline placement) — all three from `src/components/campaign/CampaignBannerPicker.vue` on `/admin/campaigns`.
- **Defined, no caller yet**: staff `GET /api/v1/banners/` (`list` filters `search`/`is_active`/`placement`/`placement_code`), `PATCH`/`DELETE /api/v1/banners/{id}/` (`update` multipart / `remove`), `POST /api/v1/banners/reorder/` (`reorder` — new `display_order` values per placement), and `GET`/`PATCH`/`DELETE /api/v1/placements/{id}/` (`getById`/`update`/`remove`).

### Domain: Blog (`src/api/blog.ts`)

Posts and tags for the storefront blog and its admin. List endpoints answer with the backend's numbered page envelope (`BlogPageResponse<T>` = `PaginatedResponse` + `total_pages` / `current_page`). The **slug is backend-generated** (read-only in the write serializers).

#### Storefront reading
- **Endpoints**: `GET /api/v1/blog/posts/` (`listPosts`) and `GET /api/v1/blog/posts/{id_or_slug}/` (`getPost` — accepts the id or the slug; **a read records a view**), `GET /api/v1/blog/posts/{id_or_slug}/tags/` (`listPostTags` — the post's tags as a bare, unpaginated list; tags are **not embedded** in the detail payload), `GET /api/v1/blog/posts/categories/` (`listBlogCategories` — categories with published-post counts), `GET /api/v1/blog/posts/most-viewed/` (`listMostViewed` — published posts ranked by `view_count`), `GET /api/v1/blog/tags/counts/` (`listTagCounts`).
- **Query Parameters** (`listPosts`): `page`, `page_size`, `search`, `status`, `category`, `categories` (comma-separated ids), `category_slug`, `tag`, `tag_slug`, `author`, `published_after`, `published_before`, `ordering`.
- **Response Structure**: `BlogPostListItem` — `{ id, title, slug, summary, card_summary, status ('DRAFT'|'PUBLISHED'), published_at, featured_image (absolute URL), featured_image_alt_text, categories: [{ id, name, slug }], created_at }`; `BlogPostDetail` adds `content` (HTML), the SEO set (`seo_title`, `seo_description`, `seo_focus_keyword`, `seo_noindex`, `seo_nofollow`), `view_count`, audit fields. Public reads return published posts only (drafts for staff callers).
- **Used By**: `useBlogStore` ([`src/stores/blog.ts`](../../src/stores/blog.ts)) → `/blog` (`src/pages/blog/BlogListPage.vue` — grid with `?category=` / `?tag=` filters mapped to `category_slug` / `tag_slug`, pagination, chips) and `/blog/:slug` (`src/pages/blog/BlogPostPage.vue` — rendered HTML content, category/tag links, clean 404 for unknown or unpublished slugs); `src/components/blog/BlogSidebar.vue` drives the categories/tags/recent/most-viewed sidebar on both pages.

#### Admin posts
- **Endpoints**: `POST /api/v1/blog/posts/` (`createPost` — always a **draft** with a generated slug), `PATCH /api/v1/blog/posts/{id_or_slug}/` (`updatePost` — never moves the post between draft and published), `DELETE .../` (`deletePost`, soft delete), `POST .../publish/` (`publishPost`, stamps `published_at`, needs `publish_blog_post`), `POST .../unpublish/` (`unpublishPost`).
- **Request Body** (`BlogPostWriteRequest`): `{ title, summary?, content?, author?, featured_image?, featured_image_alt_text?, categories?: number[], tags?: number[], seo_* }`. A `File` in `featured_image` flips the call to **multipart** (the local `sendForm` copy); otherwise JSON. `categories`/`tags` replace the set on update; `slug`/`status`/`published_at` are never accepted.
- **Category assignment**: `POST /api/v1/blog/posts/{id}/categories/` (`addPostCategories`, body `{ category_ids }`) and `DELETE /api/v1/blog/posts/{id}/categories/{categoryId}/` (`removePostCategory`) — both answer `200` with the post detail. Used by the category-assignment modal of `useAdminBlogStore` ([`src/stores/admin/blogStore.ts`](../../src/stores/admin/blogStore.ts)) → `/admin/blog` (`AdminBlogPage.vue`: posts table with search/status filters, create/edit form, publish/unpublish and delete behind confirms).
- **Tag assignment**: `POST /api/v1/blog/posts/{id}/tags/add/` (`addPostTags`, body `{ tag_ids }` — note the deployed route is **`tags/add/`**, not `tags/`) and `DELETE .../tags/{tagId}/` (`removePostTag`) — typed and defined; the admin form ships `tags[]` in the write payload instead, so these two have no caller yet.

#### Admin tags
- **Endpoints**: `GET /api/v1/blog/tags/` (`listTags`), `POST /api/v1/blog/tags/` (`createTag`), `PATCH /api/v1/blog/tags/{id}/` (`updateTag` — renames; the slug is kept so links survive), `DELETE .../` (`deleteTag`, soft delete), `POST .../{id}/fix-name/` (`fixTagName` — rewrites one name to satisfy today's name rule; `400` when nothing usable remains or the fixed name is taken), `POST /api/v1/blog/tags/fix-names/` (`fixTagNames` — bulk run, scoped with `?ids=`/`?slugs=`).
- **Query Parameters** (`listTags`): `page`, `page_size`, `search`, `is_active`, `no_blog_post`, `inappropriate` (`true` = names needing a fix, migrated data), `ordering`.
- **Response Structures**: `BlogTagListItem` / `BlogTagDetail` (`{ id, name, slug, is_active, … }`); `BlogTagFixNamesResult` — `{ fixed: [{ id, old_name, new_name }], skipped: [{ id, name, reason }], not_found: [{ identifier, type }] }`.
- **Used By**: `useAdminBlogTagStore` ([`src/stores/admin/blogTagStore.ts`](../../src/stores/admin/blogTagStore.ts)) → `/admin/blog/tags` (`AdminBlogTagsPage.vue`: tags table with CRUD, per-row fix-name, a bulk "Fix All Names" run, and the "names needing a fix" filter). `getTag` (single read) is defined with no caller yet.

### Domain: Wishlist (`src/api/wishlist.ts`)

The signed-in customer's wishlist (`/api/v1/wishlists/`). Auth-gated: anonymous calls answer `401`. Removal is by **wishlist row id**, not product id (soft delete on the backend), and the embedded `ProductList` carries the `wishlist: true|false` flag.

#### List / Add / Remove
- **Endpoints**: `GET /api/v1/wishlists/` (`wishlistApi.list`, `?page=`/`?page_size=`; rows newest first), `POST /api/v1/wishlists/` (`add`, body `{ product: <product id> }` — **idempotent**: re-adding answers the existing row), `DELETE /api/v1/wishlists/{rowId}/` (`remove`).
- **Response Structure**: `WishlistItem` — `{ id (row id), product: ProductList, created_at }` (`PaginatedResponse` for the list).
- **Used By**: `useWishlistStore` ([`src/stores/wishlist.ts`](../../src/stores/wishlist.ts)):
  - The heart toggle on `src/components/product/ProductCard.vue` (product grids) and on `/products/:id` (`ProductDetailPage.vue`) — optimistic flip, reconciled from the API answer; the toggle redirects to sign-in for guests.
  - `/wishlist` (`src/pages/WishlistPage.vue`) — the saved products grid, reusing `ProductCard`.

### Domain: CMS (`src/api/cms.ts`)

The CMS content suite (issues #108–#115): public content rendering and the admin workspaces. Public calls tolerate bare arrays or `{ results }` envelopes. Two confirmed mismatches with naive REST sketches are baked into the module: there is **no `GET /cms/pages/{id}/sections/`** (that URL is the POST-only "add row" action — composition is read from the page detail) and updates use **`PATCH`, not `PUT`** (`PUT` also works on the routes; `base_revision_id` optimistic concurrency is typed but optional).

#### Public (storefront)
- **Endpoints**:
  - `GET /api/v1/cms/public/pages/?path=` / `?slug=` (`cmsPublicApi.getPage`) — the one published page with its resolved composition; path wins over slug. Unknown/unpublished/archived paths answer `404`, mapped to `null`. `cmsPublicApi.listPages` / `cmsApi.listPublic` read the published list from the same route.
  - `GET /api/v1/cms/public/navigation/{key}/` (`getNavigation`) — nested tree per menu key (`header`/`footer`); `404` or any failure means "no CMS navigation".
  - `GET /api/v1/cms/public/sitemap/` (`getSitemap`) — published paths.
  - `GET /api/v1/cms/public/preview/{token}/` (`getPreview`) — the revision a preview token was minted for.
- **Response Structure**: `CmsPublicPage` — the page fields plus `sections` (the composition rows, each `{ type, value }` blocks); `CmsPublicNavNode` — recursive `{ label, link, children }`.
- **Used By**: `useCmsStore` ([`src/stores/cms.ts`](../../src/stores/cms.ts)) — the catch-all `/:pathMatch(.*)*` (`src/pages/CmsContentPage.vue`, registered last so static routes keep precedence; missing/unpublished paths render a clean 404) and the header/footer navigation in `AppHeader.vue` / `AppFooter.vue` (static links stay as the fallback). Shared renderers live in `src/components/cms/` (`CmsPageView`, `CmsSectionRenderer`, `CmsSectionBlockView`, `CmsNavLink`, `CmsNavList`).

#### Staff pages & composition (`cmsPagesApi`)
- **Endpoints**:
  - `GET /api/v1/cms/pages/` (`list` — drafts included; `search` is the **only** filter the API takes — the status/archived filters of the admin table are client-side), `GET /api/v1/cms/pages/{id}/` (`getById` — the detail **carries the `sections` composition**), `POST /api/v1/cms/pages/` (`create`), `PATCH /api/v1/cms/pages/{id}/` (`update`), `DELETE /api/v1/cms/pages/{id}/` (`remove`).
  - Lifecycle: `POST .../publish/`, `.../unpublish/`, `.../archive/`, `.../restore/` (all answer the page detail).
  - Revisions: `GET .../revisions/` and `POST .../rollback/` with `{ revision_id }`.
  - Preview: `POST .../preview-token/` (mints a token) then `GET /api/v1/cms/public/preview/{token}/`.
  - Section rows: `POST .../sections/` (`addSection` — inline row or a link to a global section), `GET`/`PATCH`/`DELETE .../sections/{sectionId}/` (single-row read `getSection`), `POST .../sections/{sectionId}/duplicate/`, `PUT .../sections/reorder/` with `{ order: [row ids] }`.
- **Request/Response**: page writes take the page fields + full SEO set; `CmsPageDetail` adds `sections[]`; `CmsPageSectionRow` is the row with its `{ type, value }` blocks. Every composition mutation is followed by a detail refresh (there is no collection GET).
- **Used By**: `useAdminCmsPageStore` ([`src/stores/admin/cmsPageStore.ts`](../../src/stores/admin/cmsPageStore.ts)) → `/admin/cms/pages` (`AdminCmsPagesPage.vue`: pages table, create/edit modal, lifecycle actions with confirms, revision history + rollback, preview) and `src/components/cms/CmsSectionWorkspaceModal.vue` (rows read from the **page detail**, add inline or global row incl. creating a global section on the fly, edit name/content/archived, duplicate, delete, reorder). Section kinds come from `GET /api/v1/cms/section-types/` (`cmsSectionTypesApi.list` → `CmsSectionTypeMeta`).

#### Global sections (`cmsSectionsApi`)
- **Endpoints**: `GET /api/v1/cms/sections/` (`list`), `GET`/`PATCH`/`DELETE /api/v1/cms/sections/{id}/`, `POST /api/v1/cms/sections/` (`create`), lifecycle `POST .../publish/`, `.../unpublish/`, `.../archive/` (**no `restore/` for global sections** — only pages have it), `POST .../rollback/` (`{ revision_id }`), `GET .../revisions/`, `GET .../references/` (pages using the section), `POST .../preview-token/`.
- **Used By**: `useAdminCmsPageStore` (the section workspace loads `cmsSectionsApi.list` for global rows and creates global sections inline). The remaining global-section surfaces (update/lifecycle/rollback/references/preview) are typed and defined; the workspace edits the composed rows instead.

#### Navigation (`cmsNavigationApi`)
- **Endpoints**: menus — `GET /api/v1/cms/navigation/` (`listMenus`), `GET`/`PATCH`/`DELETE .../{id}/` (`getMenu` returns the menu with nested items; `is_active` is **not writable**), `POST .../` (`createMenu`); items — `POST .../{menuId}/items/` (`createItem`), `GET`/`PATCH`/`DELETE .../items/{itemId}/` (`getItem` defined, unused — the workspace reads the whole menu), `PUT .../items/reorder/` (`reorderItems`, body `{ parent, order }`).
- **Used By**: `useAdminCmsNavigationStore` ([`src/stores/admin/cmsNavigationStore.ts`](../../src/stores/admin/cmsNavigationStore.ts)) → `/admin/cms/navigation` (`AdminCmsNavigationPage.vue` + `src/components/cms/CmsNavigationItemsModal.vue`: menus CRUD, nested items with PAGE/EXTERNAL link types, page picker via `cmsApi.listPages`, per-sibling-group reorder).

#### Media (`cmsMediaApi`)
- **Endpoints**: images — `GET /api/v1/cms/media/images/` (`listImages`), `GET .../{id}/` (`getImage`, defined; the library lists rows), `POST /api/v1/cms/media/images/` and `PATCH .../{id}/` (multipart via the local `sendForm` copy), `DELETE .../{id}/` (`removeImage` — dependency refusals surface verbatim); documents — the same five over `/api/v1/cms/media/documents/`; config — `GET /api/v1/cms/media-config/` (`getMediaConfig`, the upload size/format rules used for pre-flight validation) and `PATCH` (`updateMediaConfig`, defined; no caller yet).
- **Used By**: `useAdminCmsMediaStore` ([`src/stores/admin/cmsMediaStore.ts`](../../src/stores/admin/cmsMediaStore.ts)) → `/admin/cms/media` (`AdminCmsMediaPage.vue` + `src/components/cms/CmsMediaUploadModal.vue`: image/document tabs, upload with readable pre-flight validation, delete with dependency refusals).

#### Redirects & audit
- **Endpoints**: `GET /api/v1/cms/redirects/` (`cmsRedirectsApi.list`) and `GET .../{id}/` — a **read-only** surface (the API exposes no create/update/delete routes at all); `GET /api/v1/cms/redirects/resolve/?path=` (`resolve` — documented without a query param; `?path=` is used and `404` means "no redirect"); `GET /api/v1/cms/audit-logs/` (`cmsAuditApi.list`).
- **Used By**: `useAdminCmsRedirectStore` ([`src/stores/admin/cmsRedirectStore.ts`](../../src/stores/admin/cmsRedirectStore.ts)) → `/admin/cms/redirects` (`AdminCmsRedirectsPage.vue`, the read-only table). `resolve`, `getById` and the audit list are typed and defined with no caller yet.

### Domain: Email marketing (`src/api/email.ts`)

Templates, campaigns, contact lists, do-not-message entries, message logs and the storefront unsubscribe (issues #109/#113). Campaign lifecycle (`MessageCampaignStatus`) always comes from the backend. **Campaigns have no `DELETE`** — `cancel/` is the only stop, and the campaign stays as a record.

#### Templates (`emailTemplatesApi`)
- **Endpoints**: `GET /api/v1/email-templates/` (`list`, `search` covers name/subject/body), `GET`/`PATCH`/`DELETE .../{id}/` (`getById` defined, no caller yet; `remove` is a soft delete), `POST /api/v1/email-templates/` (`create` — `{ name, subject, body }`), and the **collection-level** `POST /api/v1/email-templates/preview/` (`preview` with the text fields + sample `first_name`/`full_name` — renders subject/body, sends and saves nothing).
- **Used By**: `useEmailTemplateStore` ([`src/stores/admin/emailTemplateStore.ts`](../../src/stores/admin/emailTemplateStore.ts)) → `/admin/email/templates` (`AdminEmailTemplatesPage.vue` + shared `src/components/marketing/MessageTemplateFormModal.vue` / `MessageTemplatePreviewModal.vue`).

#### Campaigns (`emailCampaignsApi`)
- **Endpoints**:
  - `GET /api/v1/email-campaigns/` (`list`; `status`, `audience_type`, `search`, `ordering`), `GET`/`PATCH .../{id}/` (`getById`, `update` — only a draft or scheduled campaign can be edited, `400` otherwise), `POST .../` (`create` — always a draft).
  - `GET .../{id}/preview/` (`preview` — **GET**, not POST): who would get the message right now — `{ recipients, from_customers, from_lists, skipped: { OPTED_OUT, INACTIVE, NO_EMAIL, INVALID_EMAIL, DUPLICATE, DO_NOT_MESSAGE }, skipped_total, samples: [{ email, subject, body }], warnings }`.
  - `POST .../{id}/send/` (`send`, body `{ scheduled_at? }` — omit to send now; a naive time is read in the campaign timezone): the response is the campaign **plus `warnings[]`**.
  - `POST .../{id}/cancel/` (`cancel`), `POST .../{id}/test-send/` (`testSend` `{ email }` → an `EmailLog` row), `GET .../summary/?period=` (`summary` — `today`/`7d`/`30d`/`all`).
- **Response Structure** (`EmailCampaign`): `{ id, name, template, subject, body, audience_type ('ALL'|'SELECTED'|'NONE'), customers, contact_lists, status, scheduled_at, started_at, finished_at, total_recipients, skipped, progress: { pending, in_progress, sent, failed, skipped, cancelled }, stalled, overdue_seconds, … }`.
- **Used By**: `useEmailCampaignStore` ([`src/stores/admin/emailCampaignStore.ts`](../../src/stores/admin/emailCampaignStore.ts)) → `/admin/email/campaigns` (`AdminEmailCampaignsPage.vue` + shared `MessageCampaignFormModal.vue` / `MessageCampaignPreviewModal.vue` / `MessageCampaignSendModal.vue` / `MessageTestSendModal.vue`). Preview-before-send is the default flow (recipients / skipped-by-reason / warnings / rendered samples, Send/Test from inside the preview).

#### Contact lists & do-not-message (`emailContactListsApi`, `emailDoNotMessageApi`)
- **Endpoints**:
  - `GET /api/v1/email-contact-lists/` (`list`), `GET`/`DELETE .../{id}/` (`getById` defined; the detail modal reads the list + contacts), `POST .../` (`create` — **one call creates the list and imports its first batch**, multipart so a CSV/.xlsx `file` can ride with `text`; answers the row plus the import report).
  - Import: `POST .../import-preview/` (`importPreview`, dry run), `POST .../{id}/import-preview/` (`appendPreview` — dry run for appending; existing addresses are not counted again), `POST .../{id}/import/` (`append`, needs `consent_confirmed: true`).
  - `GET .../{id}/contacts/` (`contacts`, paginated), `GET .../summary/` (`summary` — `{ lists, contacts }`).
  - Do-not-message: `GET`/`POST /api/v1/email-do-not-message/` (`list`/`create` `{ email, note? }`), `DELETE .../{id}/` (`remove`), `GET .../summary/` (`summary` — `{ blocked, customers_opted_out }`).
- **Response Structures**: `EmailContactImportReport` — `{ total_rows, valid, to_add, duplicates_in_file, already_in_list, do_not_message, already_customers, invalid, invalid_rows: [{ row, value, reason }], samples }`; `EmailContactList` rows carry `name`/`source`.
- **Used By**: `useEmailContactStore` ([`src/stores/admin/emailContactStore.ts`](../../src/stores/admin/emailContactStore.ts)) → `/admin/email/contacts` (`AdminEmailContactsPage.vue` + shared `ContactImportModal.vue` / `ImportReportPanel.vue` / `ContactListDetailModal.vue` / `DoNotMessagePanel.vue`). The import confirm stays disabled until a fresh preview exists and consent is checked.

#### Logs (`emailLogsApi`) & unsubscribe (`emailUnsubscribeApi`)
- **Endpoints**: `GET /api/v1/email-logs/` (`list`), `GET .../{id}/` (`getById` defined; no caller yet), `POST .../send-test/` (`sendTest` `{ recipient, subject?, body? }` — queued to the log), `GET .../summary/?period=` (`summary`); `GET/POST /api/v1/email/unsubscribe/?token=` (`verify` / `unsubscribe`).
- **Query Parameters** (`list`): `page`, `page_size`, `search`, `campaign`, `email_type`, `provider`, `status` (comma-separated codes `1..4`: Pending/Processing/Sent/Failed). Summaries follow the list's `email_type`/`provider`/`search` filters but **ignore `status`**.
- **Response Structures**: `EmailLog` (read-only row: `email_type`, `status`, `recipient`, `subject`, `provider`, `provider_message_id`, `error_message`, `sent_at`, `campaign`, …); `MessageLogSummary` — `{ period, total, pending, processing, in_progress, sent, failed, failure_rate }`; `EmailUnsubscribeResponse` — `{ email, unsubscribed? }` (`unsubscribed` only on the POST).
- **Used By**: `useEmailLogStore` ([`src/stores/admin/emailLogStore.ts`](../../src/stores/admin/emailLogStore.ts)) → `/admin/email/logs` (`AdminEmailLogsPage.vue`, shared `MessageLogSummaryCards`-style summary windows today/7d/30d/all). The public unsubscribe flow is `/unsubscribe` (`src/pages/UnsubscribePage.vue`) — works signed-out (the mail client may POST directly with no body, RFC 8058) with explicit loading / missing-link / expired-or-invalid / confirm / done states; it calls `emailUnsubscribeApi` directly (no store).

### Domain: SMS marketing (`src/api/sms.ts`)

The SMS mirror of the email surface (issues #111/#113): same endpoints and store/page patterns under `/api/v1/sms-templates|sms-campaigns|sms-contact-lists|sms-do-not-message|sms-logs/`, shared `src/components/marketing/*` modals rendering both channels.

#### Contract deltas from the email surface
- **Templates**: `SmsTemplate` carries `size` (`{ characters, encoding ('GSM-7'|'Unicode'), parts }`); `POST /api/v1/sms-templates/preview/` renders any body for a sample customer and answers `SmsTemplatePreview` (message + size).
- **Campaigns**: `SmsCampaign` adds `sender_type` (`MASKED` | `NON_MASKED`) and `size`; `GET .../{id}/preview/` (**GET**) adds `total_parts` and per-sample sizes to the recipients/skipped/samples/warnings shape; `send/` returns the campaign + `warnings[]`; `test-send/` takes `{ phone }`. Same no-DELETE rule (cancel only).
- **Contact lists**: create/import (`import-preview/`, `{id}/import-preview/`, `{id}/import/`) are multipart and add `add_leading_zero` (retry numbers a spreadsheet stripped of the leading 0) and per-import `source` (becomes the consent source of the added contacts); the import report adds `leading_zero_added`; contact rows carry `consent_source` / `consent_confirmed_by` / `consent_confirmed_at`.
- **Logs**: `GET /api/v1/sms-logs/` filters `campaign`/`sms_type`/`status`/`provider`/`search`; `POST .../send-test/` takes `{ phone, message?, sender_type? }`; `POST .../{id}/check-status/` pulls the gateway's delivery report for one SMS and stores it raw (`delivery_report`, `delivery_checked_at`); `GET .../summary/` follows `campaign`/`sms_type`/`provider`/`search` but ignores `status`.
- **Do-not-message**: `/api/v1/sms-do-not-message/` (`{ phone, note? }`) + `summary/` (`{ blocked, customers_opted_out }`).
- **Used By**: `useSmsTemplateStore` / `useSmsCampaignStore` / `useSmsContactStore` / `useSmsLogStore` ([`src/stores/admin/`](../../src/stores/admin)) → `/admin/sms/templates`, `/admin/sms/campaigns`, `/admin/sms/contacts`, `/admin/sms/logs` (`AdminSmsTemplatesPage.vue`, `AdminSmsCampaignsPage.vue`, `AdminSmsContactsPage.vue`, `AdminSmsLogsPage.vue` — reusing the shared marketing modals). Storefront SMS opt-out is the customer's own preference (see Customers).

### Domain: Company settings & Order notifications (`src/api/companySettings.ts`, `src/api/notifications.ts`)

#### Company settings
- **Endpoints**: `GET /api/v1/company-settings/` (`companySettingsApi.get`) and `PATCH` (`update`, all fields optional) over the seller's own details; `POST /api/v1/company-settings/logo/` (`uploadLogo`, multipart with a single `logo` file — format/size refusals come back as field errors) and `DELETE /api/v1/company-settings/logo/` (`removeLogo`, `204`).
- **Response Structure** (`CompanySettings`): `{ name, address, phone, email, website, tax_id_label, tax_id, invoice_footer_note, logo_url, effective: { …same values with env fallbacks applied, has_logo }, updated_at }` — exactly one row exists; it is created empty on first access.
- **Used By**: `useSettingsStore` ([`src/stores/admin/settingsStore.ts`](../../src/stores/admin/settingsStore.ts)) → `/admin/settings` (`AdminSettingsPage.vue`: company fields, logo upload/preview/remove, and the resolved `effective` values documents print).

#### Order notification recipients
- **Endpoints**: `GET /api/v1/email/order-notification-recipients/` (`list`; `search` covers email and name, `is_active` filters paused rows), `GET`/`PATCH`/`DELETE .../{id}/` (`getById` defined, no caller yet), `POST .../` (`create` `{ email, name?, is_active? }`).
- **Response Structure**: `OrderNotificationRecipient` — `{ id, email, name, is_active, created_at, updated_at }` (detail adds audit fields). Internal addresses notified when an order is placed or cancelled; `is_active` pauses a recipient without deleting.
- **Used By**: `useNotificationStore` ([`src/stores/admin/notificationStore.ts`](../../src/stores/admin/notificationStore.ts)) → `/admin/notifications` (`AdminNotificationsPage.vue`: table + add/edit/delete).

### Domain: Attributes (`src/api/attributes.ts`)

Admin CRUD for product attributes and their values — the surface that manages the storefront catalog facets exposed by `GET /api/v1/products/attribute-facets/`.

#### Attributes (`attributesApi`)
- **Endpoints**: `GET /api/v1/attributes/` (`list`), `GET`/`PATCH`/`DELETE .../{id}/` (`getById` defined, no caller yet), `POST .../` (`create` — the slug is generated from the name server-side).
- **Query Parameters** (list): `page`, `page_size`, `search` (name + group), `is_filterable`, `group`, `ordering` (`display_order`, `name`, `created_at`, `id`; prefix for descending).
- **Response Structure**: `Attribute` — `{ id, name, slug, group, unit, is_filterable, display_order, values_count, … }`.

#### Attribute values (`attributeValuesApi`)
- **Endpoints**: `GET /api/v1/attribute-values/` (`list`; `search`, `attribute`, `ordering`), `GET`/`PATCH`/`DELETE .../{id}/` (`getById` defined, no caller yet), `POST .../` (`create`).
- **Request/Response**: `AttributeValueCreateRequest` — `{ attribute, value }`; the endpoint is **get-or-create** (a value matching an existing one ignoring case/spaces/hyphens/underscores answers `200` with that value, `201` when created). `AttributeValue` — `{ id, attribute, value, slug, numeric_value, display_order, product_count, … }`.
- **Delete-while-in-use**: `DELETE` on an attribute or value that an active product uses answers **`400`** with the backend's in-use message (`"This value is used by N active product(s)…"`), surfaced verbatim via `formatApiError`.
- **Used By**: `useAdminAttributeStore` ([`src/stores/admin/attributeStore.ts`](../../src/stores/admin/attributeStore.ts)) → `/admin/attributes` (`AdminAttributesPage.vue`: attributes table with search/filterable/group filters, create/edit modals, values panel with add/edit/delete).

### Domain: Analytics (`src/api/analytics.ts`)

#### Visitor heartbeat (public)
- **Endpoint**: `POST /api/v1/analytics/heartbeat/` (`analyticsApi.heartbeat`, no auth) — body `{ session_id }` (client-generated, sessionStorage, 1–64 chars, never tied to an account); answers `204`.
- **Used By**: `useVisitorPresence` ([`src/composables/useVisitorPresence.ts`](../../src/composables/useVisitorPresence.ts)) — wired once in `src/App.vue` (storefront routes only): one beat on start and every 60s (inside the backend's 90s presence window); every failure is swallowed and `stop()` keeps the session id.

#### Reports (staff)
- **Endpoints**: `GET /api/v1/analytics/live-visitors/` (`liveVisitors`) and `GET /api/v1/analytics/traffic/?days=` (`traffic`).
- **Response Structure**: both answer wrapped in `{ success, data }` (`AnalyticsEnvelope<T>`). `LiveVisitorsReport` — `{ count, as_of }` (distinct sessions heartbeating in the last 90 seconds). `TrafficReport` (GA4) — `{ configured, error?, period: { days, start_date, end_date }, total_sessions, conversion_rate (percentage), channels: [{ channel, sessions }], countries: [{ country, sessions }] }`. When GA4 is not set up the API answers **HTTP 503 with `{ success, data: { configured: false, … } }`** — the module returns that body as data ("not connected"), never as an error.
- **Used By**: `useAdminAnalyticsStore` ([`src/stores/admin/analyticsStore.ts`](../../src/stores/admin/analyticsStore.ts)) → `/admin/analytics` (`AdminAnalyticsPage.vue`: live visitor count + `as_of`, traffic report with period picker and the honest not-configured state).

### Domain: System tools (`src/api/requestLogs.ts`, `src/api/inventory.ts`)

#### Request logs (read-only)
- **Endpoints**: `GET /api/v1/request-logs/` (`requestLogsApi.list`) and `GET /api/v1/request-logs/{id}/` (`getById`). Create/update/delete are **not routed** (405), so no client calls exist.
- **Query Parameters** (list): `page`, `page_size`, `search`, `ordering`, `user`, `is_authenticated`, `ip_address`, `client_type`, `request_method`, `status_code`/`status_code_min`/`status_code_max`, `min_duration_ms`/`max_duration_ms`, `has_error`, `error_message`, `created_after`/`created_before`/`created_date`/`created_hour`, `request_path`, `route_pattern`, `outcome`, `exception_type`.
- **Response Structure**: `RequestLog` (lean row: request identity, user summary, method/path, status, outcome, duration and sizes) and `RequestLogDetail` (browser/OS/device, headers, timings, error fields). The payload fields (`request_body`, `form_fields`, `response_body`, `error_details`, `traceback`) are **permission-gated server-side and arrive omitted** without their `view_request_log_*` permissions — render them only when present.
- **Used By**: `useAdminRequestLogStore` ([`src/stores/admin/systemStore.ts`](../../src/stores/admin/systemStore.ts)) → the "Request Logs" tab of `/admin/request-logs` (`AdminRequestLogsPage.vue`: search, method, status band, outcome, date filters; detail modal).

#### Inventory movements (read-only)
- **Endpoint**: `GET /api/v1/inventory-movements/` (`inventoryApi.listMovements`; `movement_type`, `product`, `variant`, `ordering`, `page`/`page_size`; newest first by default) → `InventoryMovement` — `{ id, product_variant (display string), quantity (signed), movement_type ('PURCHASE'|'SALE'|'REFUND'|'ADJUSTMENT'|'OPENING'), reference_type, reference_id, created_at, created_by }`. The audit trail of stock in/out; the create route belongs to the owning flows (POS, purchases).
- **Used By**: `useAdminInventoryMovementStore` (same file) → the "Inventory Movements" tab of `/admin/request-logs` (movement type and product filters). Image maintenance lives in the product-images domain above.

## 4. Locally-driven State (no API integration)

These features are intentionally mock/local today; no endpoint is called for them:

- **Task board** ([`src/stores/admin/taskStore.ts`](../../src/stores/admin/taskStore.ts), `/admin/tasks`): a local demo board seeded from [`src/mock/admin/tasks.ts`](../../src/mock/admin/tasks.ts) — there is no tasks API. The UI labels it "Demo / local data" (resets on reload) and the sidebar carries a "Demo" badge. This is now the **only** mock-driven surface in the app.
- Former mock seams are removed: the admin order/supplier stores no longer seed fabricated rows, the mock campaign store is gone (campaigns are API-backed), and the blog, wishlist, CMS, marketing, settings, attributes, analytics and system-tools surfaces are all real API integrations. A few unused mock files may still exist under [`src/mock`](../../src/mock) but nothing imports them.
- Local-only behaviours that are deliberately not API-backed: the **guest cart** ([`src/stores/cart.ts`](../../src/stores/cart.ts)) merges into the server cart on sign-in (see the Cart domain), and shipping/tax estimates outside checkout stay local heuristics — real pricing arrives through `POST /api/v1/checkout/validate/`. Client-side display filters (banner time windows, CMS pages table status/archived filters, blog chips) run over fetched rows rather than new endpoints.

## 5. Type Coverage Analysis

- All operations are typed through request/response interfaces in [`src/api/types.ts`](../../src/api/types.ts), including `ApiError` for thrown errors and `PaginatedResponse<T>` for every list endpoint. The newer surfaces keep their contracts in delimited blocks per topic (server catalog #94, product images #92, order tracking #93, banners #117, verification #95, CMS #108–#115, blog #104, wishlist #107, verify-email #107, email #109, SMS #111, marketing data #113, company settings #114, attributes #116, analytics #118, system tools #120, permissions #123).
- Known looseness (accepted deliberately today):
  - `SaleList.customer`, `SaleList.account`, `SaleList.payment_method`, `PurchaseList.supplier`, `PurchaseList.account` accept either an object or an id.
  - `SaleStatus` is `string` (the concrete status values come from `/api/v1/sales/statuses/`).
  - `CartProductRef` stays loose on purpose: the cart endpoint embeds a full product representation and the storefront consumes only identity, price and an image.
  - Blog and CMS list calls accept both a bare array and the backend's page/envelope shapes (`BlogPageResponse`, `rowsOf`/`envelopeOf`).
  - `BannerDisplay` window fields are optional (`is_active`/`start_at`/`end_at` may be omitted by a slim public serializer; missing = no restriction).
  - `AdminUserProfile` extends `UserProfile` with optional `permissions`/`role`/`is_superadmin` so older cached profiles without the fields still type-check.

## 6. Route ↔ API Mapping

### Storefront
| Route | Page | API-backed stores |
|---|---|---|
| `/` | `HomePage.vue` | `useProductStore` (products, variants), `useCampaignStore` (live campaigns strip + `listDisplayByIds` banners), `HomeBannerStrip.vue` (placements + banners API directly) |
| `/campaign/:slug` | `CampaignPage.vue` | `useCampaignStore` (public landing + `products?campaign=` + banner resolution) |
| `/products`, `/products/:id` | `ProductsPage.vue`, `ProductDetailPage.vue` | `useProductStore` (catalog query, `attribute-facets`, category tree/price range), `useProductVariants`; `/products/:id` also `useReviewStore` + `useQuestionStore` (reviews & Q&A) + `useWishlistStore` (heart) |
| `/wishlist` | `WishlistPage.vue` | `useWishlistStore` (wishlists API; `ProductCard` hearts toggle rows) |
| `/blog`, `/blog/:slug` | `BlogListPage.vue`, `BlogPostPage.vue` | `useBlogStore` (posts, tags, categories, most-viewed) + `BlogSidebar.vue` |
| `/cart`, `/checkout` | `CartPage.vue`, `CheckoutPage.vue` | `useCartStore` (cart API for signed-in customers, local for guests), `useCheckoutStore` (addresses, delivery options, checkout validate/confirm) |
| `/orders`, `/orders/:id`, `/invoice/:orderId` | `OrdersPage.vue`, `OrderDetailPage.vue`, `InvoicePage.vue` | `useOrderStore` (customer orders API: list, detail, cancel, invoice PDF) |
| `/track-order` | `TrackOrderPage.vue` | `ordersApi.trackOrderByInvoice` directly (public tracking) |
| `/login`, `/register`, `/profile` | auth pages | `useAuthStore` (auth API: login, register, `users/me`, change-password via `usersApi`); `/profile` also `useContactVerification` (email/phone verification + SMS opt-out) and `useAddressStore` (saved addresses) |
| `/forgot-password`, `/reset-password` | `ForgotPasswordPage.vue`, `ResetPasswordPage.vue` | `useAuthStore` (password reset request/confirm) |
| `/verify-email` | `VerifyEmailPage.vue` | `verificationApi.confirmEmailVerification` directly (`?token=`; completes the emailed link) |
| `/unsubscribe` | `UnsubscribePage.vue` | `emailUnsubscribeApi` directly (`GET/POST /api/v1/email/unsubscribe/?token=`; works signed-out) |
| `/:pathMatch(.*)*` (catch-all, registered last) | `CmsContentPage.vue` | `useCmsStore` (public CMS pages by path/slug; header/footer navigation in `AppHeader.vue`/`AppFooter.vue` with static fallback) |

### Admin (`/admin/*`, lazy-loaded, guarded by `meta.requiresAuth` in [`src/admin/router/index.ts`](../../src/admin/router/index.ts))
| Route | Page | API-backed stores |
|---|---|---|
| `/admin/login` | `AdminLoginPage.vue` | `useAdminAuthStore` (auth) |
| `/admin/dashboard` | `AdminDashboardPage.vue` | order, inventory, account, customer stores |
| `/admin/customers`, `/admin/customers/:id` | customers pages | `useCustomerStore` |
| `/admin/products`, `/admin/products/:id`, `/admin/categories` | catalog pages | `useAdminProductStore`, `useInventoryStore`, `useCategoryStore`; `/admin/products/:id` also `useAdminImageStore` (gallery) + `useAdminImageMaintenanceStore` (`ImageMaintenanceActions.vue`) |
| `/admin/attributes` | `AdminAttributesPage.vue` | `useAdminAttributeStore` (attributes + values API) |
| `/admin/orders`, `/admin/order-management`, `/admin/orders/:id` | order pages | `useAdminOrderStore` (sales + statuses + payment methods; `salesApi.getChannels` directly on `AdminOrdersPage.vue`), `useAccountStore` |
| `/admin/purchases` | `AdminPurchasesPage.vue` | `usePurchaseStore`, `useSupplierStore`, `useCategoryStore`, `useAccountStore` |
| `/admin/suppliers` | `AdminSuppliersPage.vue` | `useSupplierStore`, `useCategoryStore` |
| `/admin/accounts` | `AdminAccountsPage.vue` | `useAccountStore`, `usePaymentMethodStore`, `useTransactionTypesStore` |
| `/admin/reports` | `AdminReportsPage.vue` | order, inventory, account, customer stores |
| `/admin/reviews`, `/admin/product-questions` | `AdminReviewsPage.vue`, `AdminProductQuestionsPage.vue` | `useAdminReviewStore`, `useAdminQuestionStore` (moderation) |
| `/admin/campaigns` | `AdminCampaignsPage.vue` | `useAdminCampaignStore` (campaigns API: list, create/edit, preview/publish/cancel/clone; `CampaignBannerPicker.vue` calls banners/placements API directly) |
| `/admin/blog`, `/admin/blog/tags` | `AdminBlogPage.vue`, `AdminBlogTagsPage.vue` | `useAdminBlogStore`, `useAdminBlogTagStore` (posts + tags, fix-name runs) |
| `/admin/cms` (redirect) → `/admin/cms/pages` | `AdminCmsPagesPage.vue` | `useAdminCmsPageStore` (pages, lifecycle, revisions/rollback, preview; `CmsSectionWorkspaceModal.vue` for composition) |
| `/admin/cms/media` | `AdminCmsMediaPage.vue` | `useAdminCmsMediaStore` (+ `CmsMediaUploadModal.vue`) |
| `/admin/cms/navigation` | `AdminCmsNavigationPage.vue` | `useAdminCmsNavigationStore` (+ `CmsNavigationItemsModal.vue`) |
| `/admin/cms/redirects` | `AdminCmsRedirectsPage.vue` | `useAdminCmsRedirectStore` (read-only) |
| `/admin/email/templates`, `/admin/email/campaigns` | `AdminEmailTemplatesPage.vue`, `AdminEmailCampaignsPage.vue` | `useEmailTemplateStore`, `useEmailCampaignStore` (shared `src/components/marketing/*` modals) |
| `/admin/email/contacts`, `/admin/email/logs` | `AdminEmailContactsPage.vue`, `AdminEmailLogsPage.vue` | `useEmailContactStore`, `useEmailLogStore` (import preview → import, do-not-message, logs + summaries) |
| `/admin/sms/templates`, `/admin/sms/campaigns` | `AdminSmsTemplatesPage.vue`, `AdminSmsCampaignsPage.vue` | `useSmsTemplateStore`, `useSmsCampaignStore` (shared marketing modals; parts in previews) |
| `/admin/sms/contacts`, `/admin/sms/logs` | `AdminSmsContactsPage.vue`, `AdminSmsLogsPage.vue` | `useSmsContactStore`, `useSmsLogStore` (+ `sms-logs/{id}/check-status/`) |
| `/admin/settings` | `AdminSettingsPage.vue` | `useSettingsStore` (company settings + logo upload) |
| `/admin/notifications` | `AdminNotificationsPage.vue` | `useNotificationStore` (order notification recipients) |
| `/admin/analytics` | `AdminAnalyticsPage.vue` | `useAdminAnalyticsStore` (live visitors + GA4 traffic) |
| `/admin/request-logs` | `AdminRequestLogsPage.vue` | `useAdminRequestLogStore`, `useAdminInventoryMovementStore` (System Tools tabs) |
| `/admin/tasks` | `AdminTasksPage.vue` | local demo board (see §4) |

### Consumption Logic
- Storefront and admin both assemble view state from several endpoints (e.g., a product page = products + variants; an admin sale = sales + statuses + payment methods).
- List stores normalize backend rows into UI models (`normalizeSaleOrder`, `mapApiProduct`) rather than rendering raw API responses.
