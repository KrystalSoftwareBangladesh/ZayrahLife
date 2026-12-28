# Frontend API Endpoint Reference

This document is the authoritative inventory of all API operations integrated in the ZayrahLife frontend. Every entry lists the endpoint, its method, the API module that calls it, and where in the app that call is used.

## Summary Statistics
| Metric | Value |
|---|---|
| Total Unique Operations | 112 |
| GET | 44 |
| POST | 39 |
| PATCH | 15 |
| DELETE | 13 |
| PUT | 1 |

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
- **Layering**: [`src/api`](../../src/api) (endpoint calls, typed payloads) → [`src/stores`](../../src/stores) (Pinia stores, data mapping) → pages/components. Request/response interfaces live in [`src/api/types.ts`](../../src/api/types.ts).
- **Call sites**: the raw endpoint call-site dump lives in [`all_api_calls.txt`](../../all_api_calls.txt). Only one call exists outside the API layer: `AdminOrdersPage.vue` calls `salesApi.getChannels()` directly.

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
| `/api/v1/customers/` | GET | Customers | `customersApi.list` |
| `/api/v1/customers/` | POST | Customers | `customersApi.create` |
| `/api/v1/customers/{id}/` | GET | Customers | `customersApi.getById` |
| `/api/v1/customers/{id}/` | PATCH | Customers | `customersApi.update` |
| `/api/v1/customers/{id}/` | DELETE | Customers | `customersApi.delete` |
| `/api/v1/categories/` | GET | Categories | `categoriesApi.list` |
| `/api/v1/categories/` | POST | Categories | `categoriesApi.create` |
| `/api/v1/categories/{id}/` | GET | Categories | `categoriesApi.getById` |
| `/api/v1/categories/{id}/` | PATCH | Categories | `categoriesApi.update` |
| `/api/v1/categories/{id}/` | DELETE | Categories | `categoriesApi.delete` |
| `/api/v1/products/` | GET | Products | `productsApi.list` |
| `/api/v1/products/` | POST | Products | `productsApi.create` |
| `/api/v1/products/{id}/` | GET | Products | `productsApi.getById` |
| `/api/v1/products/{id}/` | PATCH | Products | `productsApi.update` |
| `/api/v1/products/{id}/` | DELETE | Products | `productsApi.delete` |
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
- **Response Structure**: `UserProfile` — `{ id, full_name, first_name, middle_name, last_name, email, username, groups }`
- **Used By**:
  - Admin: `useAdminAuthStore.fetchProfile` (after login and on session restore; the profile is cached in `localStorage['adminUser']`). Admin privileges are derived from `groups` (`isAdmin` checks `groups.includes(1)`).
  - Storefront: `useAuthStore` (`src/stores/auth.ts`) loads the session profile (`restoreSession` on first protected navigation) and saves profile edits from `/profile` (`ProfilePage.vue`).
- **Change password**: `POST /api/v1/users/me/change-password/` (`usersApi.changePassword` in [`src/api/users.ts`](../../src/api/users.ts)) with `{ old_password, new_password }` — the "Change Password" modal in the Account Actions section of `/profile`, validated client-side and surfaced through `formatApiError`.

#### Password Reset
- **Endpoints**: `/api/v1/auth/password-reset/request/` (`POST` `{ email }`) and `/api/v1/auth/password-reset/confirm/` (`POST` `{ uid, token, new_password, confirm_new_password }`)
- **Response Structure**: a simple message envelope (`{ message? }` or `204`); the uid/token are taken from the emailed reset link.
- **Used By**: `useAuthStore.requestPasswordReset` / `confirmPasswordReset` → `/forgot-password` (`ForgotPasswordPage.vue`: email form → "check your email" state with resend) and `/reset-password` (`ResetPasswordPage.vue`: reads `uid`/`token` from the query — with a `uidb64` fallback for the uid — new + confirm password, a dedicated invalid/expired-link state, and a success state). `LoginPage.vue` links into the flow. Invalid-token detection is heuristic (HTTP 401/403/404/410 or a token/expired-style message); other errors stay inline.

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

### Domain: Products (`src/api/products.ts`)

#### List Products
- **Endpoint**: `/api/v1/products/` — `GET`
- **Query Parameters**: `page`, `page_size`, `search`, `category` (single category id), `campaign` (campaign slug — the products of a live campaign; upcoming and out-of-stock products are excluded)
- **Response Structure**: `PaginatedResponse<ProductList>` — `{ id, name, category (category name string), current_selling_price (the regular price) }` plus the catalog fields the storefront consumes: `slug`, `description` / `short_description`, `brand`, `images[]` / `default_image`, `price` / `effective_price` (what the customer pays), `discount_percent`, `discount_ends_at`, `is_on_sale`, `is_out_of_stock`, `is_upcoming`, `warranty`. The rich fields are declared optional in `src/api/types.ts` so slim payloads still map.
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

## 4. Locally-driven State (no API integration)

These features are intentionally mock/local today; no endpoint is called for them:

- **Guest cart** ([`src/stores/cart.ts`](../../src/stores/cart.ts)): signed-in customers sync with `/api/v1/cart/items/` (see the Cart domain above); guests keep a local cart that merges into the account cart on sign-in. Shipping/tax totals are still local heuristics — real pricing arrives at checkout through `POST /api/v1/checkout/validate/`.
- **Task board** ([`src/stores/admin/taskStore.ts`](../../src/stores/admin/taskStore.ts), `/admin/tasks`): a local demo board seeded from [`src/mock/admin/tasks.ts`](../../src/mock/admin/tasks.ts) — there is no tasks API. The UI labels it "Demo / local data" (resets on reload) and the sidebar carries a "Demo" badge.
- Former mock seams are removed: the admin order/supplier stores no longer seed fabricated rows and the mock campaign store is gone (campaigns are API-backed). A few unused mock files may still exist under [`src/mock`](../../src/mock) but nothing imports them.

## 5. Type Coverage Analysis

- All operations are typed through request/response interfaces in [`src/api/types.ts`](../../src/api/types.ts), including `ApiError` for thrown errors and `PaginatedResponse<T>` for every list endpoint.
- Known looseness (accepted deliberately today):
  - `SaleList.customer`, `SaleList.account`, `SaleList.payment_method`, `PurchaseList.supplier`, `PurchaseList.account` accept either an object or an id.
  - `SaleStatus` is `string` (the concrete status values come from `/api/v1/sales/statuses/`).
  - `CartProductRef` stays loose on purpose: the cart endpoint embeds a full product representation and the storefront consumes only identity, price and an image.

## 6. Route ↔ API Mapping

### Storefront
| Route | Page | API-backed stores |
|---|---|---|
| `/` | `HomePage.vue` | `useProductStore` (products, variants), `useCampaignStore` (live campaigns strip) |
| `/campaign/:slug` | `CampaignPage.vue` | `useCampaignStore` (public landing + `products?campaign=`) |
| `/products`, `/products/:id` | `ProductsPage.vue`, `ProductDetailPage.vue` | `useProductStore`, `useProductVariants`; `/products/:id` also `useReviewStore` + `useQuestionStore` (reviews & Q&A) |
| `/cart`, `/checkout` | `CartPage.vue`, `CheckoutPage.vue` | `useCartStore` (cart API for signed-in customers, local for guests), `useCheckoutStore` (addresses, delivery options, checkout validate/confirm) |
| `/orders`, `/orders/:id`, `/invoice/:orderId` | `OrdersPage.vue`, `OrderDetailPage.vue`, `InvoicePage.vue` | `useOrderStore` (customer orders API: list, detail, cancel, invoice PDF) |
| `/login`, `/register`, `/profile` | auth pages | `useAuthStore` (auth API: login, register, `users/me`, change-password via `usersApi`); `/profile` also uses `useAddressStore` (saved addresses) |
| `/forgot-password`, `/reset-password` | `ForgotPasswordPage.vue`, `ResetPasswordPage.vue` | `useAuthStore` (password reset request/confirm) |

### Admin (`/admin/*`, lazy-loaded, guarded by `meta.requiresAuth` in [`src/admin/router/index.ts`](../../src/admin/router/index.ts))
| Route | Page | API-backed stores |
|---|---|---|
| `/admin/login` | `AdminLoginPage.vue` | `useAdminAuthStore` (auth) |
| `/admin/dashboard` | `AdminDashboardPage.vue` | order, inventory, account, customer stores |
| `/admin/customers`, `/admin/customers/:id` | customers pages | `useCustomerStore` |
| `/admin/products`, `/admin/products/:id`, `/admin/categories` | catalog pages | `useAdminProductStore`, `useInventoryStore`, `useCategoryStore` |
| `/admin/orders`, `/admin/order-management`, `/admin/orders/:id` | order pages | `useAdminOrderStore` (sales + statuses + payment methods; `salesApi.getChannels` directly on `AdminOrdersPage.vue`), `useAccountStore` |
| `/admin/purchases` | `AdminPurchasesPage.vue` | `usePurchaseStore`, `useSupplierStore`, `useCategoryStore`, `useAccountStore` |
| `/admin/suppliers` | `AdminSuppliersPage.vue` | `useSupplierStore`, `useCategoryStore` |
| `/admin/accounts` | `AdminAccountsPage.vue` | `useAccountStore`, `usePaymentMethodStore`, `useTransactionTypesStore` |
| `/admin/reports` | `AdminReportsPage.vue` | order, inventory, account, customer stores |
| `/admin/reviews`, `/admin/product-questions` | `AdminReviewsPage.vue`, `AdminProductQuestionsPage.vue` | `useAdminReviewStore`, `useAdminQuestionStore` (moderation) |
| `/admin/campaigns` | `AdminCampaignsPage.vue` | `useAdminCampaignStore` (campaigns API: list, create/edit, preview/publish/cancel/clone) |
| `/admin/tasks` | `AdminTasksPage.vue` | local demo board (see §4) |

### Consumption Logic
- Storefront and admin both assemble view state from several endpoints (e.g., a product page = products + variants; an admin sale = sales + statuses + payment methods).
- List stores normalize backend rows into UI models (`normalizeSaleOrder`, `mapApiProduct`) rather than rendering raw API responses.
