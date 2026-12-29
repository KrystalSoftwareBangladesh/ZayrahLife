export interface TokenPair {
  access: string
  refresh: string
}

export interface LoginRequest {
  credential: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  confirm_password: string
  first_name: string
  middle_name?: string
  last_name?: string
  phone: string
}

export interface RegisterResponseData {
  id: number
  user_id: number
  email: string
  first_name: string
  last_name: string
  middle_name: string
  phone: string
  customer_type: string
  created_at: string
  /** JWT access token — the same session an equivalent login would start. */
  access: string
  /** JWT refresh token. */
  refresh: string
}

export interface RegisterResponse {
  message: string
  data: RegisterResponseData
}

export interface UpdateSelfProfileRequest {
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  username?: string
  /** Accepted by the backend only while the account has none; never a change. */
  email?: string
  phone?: string
}

// ── Password reset (issue#82) ───────────────────────────────────
export interface PasswordResetRequestPayload {
  email: string
}

export interface PasswordResetConfirmPayload {
  /** Base64 user id, taken from the emailed reset link. */
  uid: string
  /** One-time reset token, taken from the emailed reset link. */
  token: string
  new_password: string
  confirm_new_password: string
}

/** Both endpoints answer with a simple message envelope (or `204`). */
export interface PasswordResetResponse {
  message?: string
}
// ── End password reset (issue#82) ────────────────────────────────

/** The product as embedded in a cart line. Shaped loosely on purpose: the
 *  cart endpoint embeds a full product representation, of which the storefront
 *  only needs identity, price and an image. */
export interface CartProductRef {
  id: number
  name: string
  current_selling_price?: string | number | null
  price?: string | number | null
  image?: string | null
  default_image?: string | { image?: string } | null
  images?: Array<string | { image?: string }>
  stock?: number
  current_stock?: number
}

export interface CartItemResponse {
  id: number
  quantity: number
  product: CartProductRef
}

/** The list endpoint may answer with a bare array, `{ results }` or `{ items }`. */
export type CartItemsEnvelope =
  | CartItemResponse[]
  | { results?: CartItemResponse[]; items?: CartItemResponse[] }

// ── Customer orders ─────────────────────────────────────────────

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'PACKAGED'
  | 'SHIPPED'
  | 'OUT_OF_DELIVERY'
  | 'DELIVERED'
  | 'RETURNED'
  | 'CANCELLED'

export type OrderPaymentStatus = 'UNPAID' | 'COLLECTED'

export interface OrderItemVariantRef {
  id: number
  sku: string
  name: string | null
  product: string | { id?: number | string; name?: string | null; slug?: string | null } | null
  slug?: string | null
  product_slug?: string | null
}

export interface OrderItemResponse {
  id: number
  product_variant: OrderItemVariantRef | null
  product_name: string
  product_slug?: string | null
  /** Catalog product id when the payload resolves one — "Buy again" re-adds
   *  product-level cart lines (the cart API merges per product). */
  product_id?: number | null
  /** Absolute URL of the product's default image; `null` when the product has none. */
  product_image?: string | null
  quantity: number
  unit_price: string | number
  /** The regular price when the order was placed; null without a product discount. */
  original_unit_price?: string | number | null
  campaign_name?: string | null
  line_total: string | number
}

export interface OrderAddressResponse {
  first_name: string
  last_name: string
  company: string
  address_1: string
  address_2: string
  city: string
  state: string
  postcode: string
  country: string
  phone: string
}

export interface OrderPricingResponse {
  subtotal?: string | number
  shipping_charge?: string | number
  discount_total?: string | number
  tax_total?: string | number
  grand_total?: string | number
}

export interface OrderSummaryResponse {
  id: number
  invoice_number: string | null
  status: OrderStatus
  payment_status: OrderPaymentStatus
  total_amount: string | number
  item_count: number
  created_at: string
  sale_date: string
  channel?: string
  customer?: { full_name?: string; user?: { username: string } } | null
}

export interface OrderDetailResponse {
  id: number
  invoice_number: string | null
  status: OrderStatus
  payment_status: OrderPaymentStatus
  channel: string
  customer?: {
    id: number
    user?: { id: number; username: string } | null
    full_name?: string
    first_name?: string
    middle_name?: string
    last_name?: string
    email?: string
    phone?: string
  } | null
  items: OrderItemResponse[]
  /** Customer order API: grouped totals. */
  pricing?: OrderPricingResponse | null
  shipping_address?: OrderAddressResponse | null
  billing_address?: OrderAddressResponse | null
  shipping_method?: { id: number; name: string; code: string } | null
  /** Flat totals (older shape / admin sale API). */
  subtotal_amount?: string | number
  discount_amount?: string | number
  tax_amount?: string | number
  shipping_amount?: string | number
  total_amount?: string | number
  notes?: string | null
  tracking_number?: string | null
  created_at: string
  sale_date: string
  status_label?: string
}

export interface OrderCancelResponse {
  id: number
  status: string
  message?: string
}

// ── Checkout ────────────────────────────────────────────────────

export interface CheckoutValidatePayload {
  shipping_address_id: number
  shipping_method_id: number
  /** A saved BILLING address; `null`/omitted means "same as shipping". */
  billing_address_id?: number | null
}

export interface CheckoutCartItemResponse {
  id: number
  product_id: number
  product_name: string
  quantity: number
  unit_price: string | number
  line_total: string | number
}

export interface CheckoutPricingResponse {
  subtotal: string | number
  shipping_charge: string | number
  discount_total: string | number
  tax_total: string | number
  grand_total: string | number
}

export interface CheckoutShippingResponse {
  address_id: number
  method_id: number
  method_name: string
  method_code: string
  zone_name: string
  zone_code: string
  base_charge: string | number
  is_free_shipping: boolean
  free_shipping_threshold: string | number | null
}

export interface CheckoutValidateResponse {
  is_valid: boolean
  cart: { id: number; items: CheckoutCartItemResponse[] } | null
  pricing: CheckoutPricingResponse | null
  shipping: CheckoutShippingResponse | null
  errors: string[]
}

export interface CheckoutConfirmPayload {
  shipping_address_id: number
  shipping_method_id: number
  billing_address_id?: number | null
  /** One key per checkout attempt; reused on retries of that attempt. */
  idempotency_key: string
  notes?: string
}

// ── Customer addresses ──────────────────────────────────────────

export type CustomerAddressType = 'BILLING' | 'SHIPPING' | string

export interface CustomerAddress {
  id: number
  address_type: CustomerAddressType
  first_name: string
  last_name: string
  phone?: string | null
  city: string
  state?: string | null
  country: string
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  postcode?: string | null
  /** Delivery area (shipping zone id) chosen for this address; null for legacy rows. */
  shipping_zone?: number | null
  shipping_zone_name?: string | null
  shipping_zone_code?: string | null
  created_at?: string
}

export interface CustomerAddressCreateRequest {
  address_type: string
  first_name: string
  last_name: string
  company?: string
  address_1: string
  address_2?: string
  city: string
  state: string
  postcode: string
  country: string
  phone: string
  /** Active shipping zone (delivery area) id. */
  shipping_zone?: number | null
}

export type CustomerAddressUpdateRequest = Partial<CustomerAddressCreateRequest>

// ── Shipping (storefront) ───────────────────────────────────────

export interface ShippingOptionItem {
  shipping_method_id: number
  shipping_method_name: string
  shipping_method_code: string
  base_charge: string | number
  shipping_charge: string | number
  is_free_shipping: boolean
  free_shipping_threshold: string | number | null
  zone_name: string
  zone_code: string
}

export interface ShippingOptionsResponse {
  zone: { id: number; name: string; code: string }
  cart_subtotal: string | number
  options: ShippingOptionItem[]
}

export interface AvailableShippingZone {
  id: number
  name: string
  code: string
  description: string
  is_default: boolean
  display_order: number
}

// ── Product reviews ─────────────────────────────────────────────

export interface ReviewAuthor {
  id: number
  full_name: string
}

export interface ProductReview {
  id: number
  rating: number
  title: string
  body: string
  /** 1 Pending, 2 Approved, 3 Rejected (numeric on the storefront API). */
  status: number | string
  status_label?: string
  is_verified_purchase: boolean
  created_at: string
  created_by: ReviewAuthor | null
}

export interface ProductReviewSummary {
  average_rating: number | null
  total_reviews: number
}

export type ReviewEligibilityReason = 'NOT_PURCHASED' | 'ALREADY_REVIEWED' | null

export interface ReviewEligibility {
  can_review: boolean
  reason: ReviewEligibilityReason
}

export interface ReviewCreateRequest {
  product: number
  rating: number
  title: string
  body: string
}

// ── Rating summaries & self-service password change (issue #85) ─
// BEGIN issue#85 block

/**
 * Rating fields if a product payload ever embeds them. The live product
 * payload carries none, so `review-summary` stays the source; a summary is
 * only treated as known when the review count is a real positive number.
 */
export interface EmbeddedRatingSummary {
  average_rating?: number | null
  total_reviews?: number | null
  /** Mapped view-model naming (`useProductStore` products). */
  rating?: number | null
  reviewCount?: number | null
}

/** POST /api/v1/users/me/change-password/ body. */
export interface ChangePasswordRequest {
  old_password: string
  new_password: string
}

/** Short acknowledgement; no specific payload shape is relied upon. */
export interface ChangePasswordResponse {
  message?: string
  detail?: string
}

// END issue#85 block

// ── Product questions ───────────────────────────────────────────

export type ProductQuestionSource = 'CUSTOMER' | 'STAFF'
export type ProductQuestionStatus = 'PUBLISHED' | 'PENDING' | 'HIDDEN'

export interface ProductQuestion {
  id: number
  question: string
  answer: string | null
  asker_name: string
  source: ProductQuestionSource
  status: ProductQuestionStatus
  created_at: string
  answered_at: string | null
}

/** Signed-in askers send `question` only; guests must leave a contact. */
export interface ProductQuestionCreateRequest {
  question: string
  name?: string
  email?: string
  phone?: string
}

// ── Admin moderation (reviews & questions) ──────────────────────

export interface AdminReviewProductRef {
  id: number
  name: string
  slug?: string
}

export interface AdminReviewUserRef {
  id: number
  full_name: string
  email?: string
  username?: string
}

export interface AdminReview {
  id: number
  rating: number
  title: string
  body: string
  /** 1 Pending, 2 Approved, 3 Rejected. */
  status: number | string
  status_label?: string
  is_verified_purchase: boolean
  created_at: string
  updated_at?: string
  product: AdminReviewProductRef | null
  reviewer: AdminReviewUserRef | null
  approved_at?: string | null
  approved_by?: { id: number; full_name: string } | null
}

export interface AdminReviewListParams {
  page?: number
  page_size?: number
  search?: string
  /** 1 Pending, 2 Approved, 3 Rejected. */
  status?: number
  rating?: number
  product?: number
}

export interface AdminProductQuestion {
  id: number
  product: AdminReviewProductRef | null
  question: string
  answer: string | null
  status: ProductQuestionStatus
  source: ProductQuestionSource
  display_order?: number
  asker_name?: string
  asked_by?: AdminReviewUserRef | null
  contact_email?: string | null
  contact_phone?: string | null
  answered_by?: { id: number; full_name: string } | null
  answered_at?: string | null
  created_at: string
  updated_at?: string
}

export interface AdminProductQuestionListParams {
  page?: number
  page_size?: number
  search?: string
  status?: ProductQuestionStatus
  source?: ProductQuestionSource
  product?: number
}

/** Creates a staff FAQ; it is published at once. */
export interface AdminProductQuestionCreateRequest {
  product: number
  question: string
  answer?: string
  display_order?: number
}

export interface AdminProductQuestionUpdateRequest {
  question?: string
  answer?: string
  display_order?: number
}

export interface TokenRefreshRequest {
  refresh: string
}

export interface TokenRefreshResponse {
  access: string
}

export interface UserProfile {
  id: number
  full_name: string
  first_name: string | null
  middle_name: string | null
  last_name: string | null
  email: string | null
  username: string
  groups: number[]
}

export type CustomerType = 'POS' | 'FACEBOOK' | 'WEBSITE'

export interface CustomerProfileList {
  id: number
  full_name: string
  email: string
  phone: string | null
  facebook_profile_url: string | null
  customer_type: CustomerType
  created_at: string
}

export interface CustomerProfileDetail extends CustomerProfileList {
  first_name: string
  middle_name: string
  last_name: string
  notes: string
  is_active: boolean
  updated_at: string
  // Issue #147 (customer 360) — rendered by the detail endpoint.
  /** Backing auth account id (phone-verifications are keyed by user). */
  user_id?: number
  phone_verified?: boolean
  /** OWNER / STAFF / CUSTOMER. */
  role?: string
  date_joined?: string
  sms_marketing_opt_out?: boolean
  sms_marketing_changed_at?: string | null
  sms_marketing_changed_by?: 'CUSTOMER' | 'STAFF' | ''
}

export interface CustomerCreateRequest {
  first_name: string
  middle_name?: string
  last_name?: string
  email?: string
  phone?: string | null
  facebook_profile_url?: string | null
  customer_type?: CustomerType
  notes?: string
}

export interface CustomerUpdateRequest {
  first_name?: string
  middle_name?: string
  last_name?: string
  phone?: string | null
  facebook_profile_url?: string | null
  customer_type?: CustomerType
  notes?: string
  /** Issue #147: staff toggle for the promotional-SMS opt-out. */
  sms_marketing_opt_out?: boolean
}

export interface CustomerProfileDetailRequest {
  phone?: string | null
  facebook_profile_url?: string | null
  customer_type?: CustomerType
  notes?: string
  is_active?: boolean
}

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface CustomerListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  customer_type?: CustomerType
  is_active?: boolean
}

export interface Category {
  id: number
  name: string
  slug: string
  description: string | null
  parent: number | null
  created_at: string
  updated_at: string
  // BEGIN issue#148 block — menu/featured/ordering fields
  // (optional: the admin list rows carry `show_in_menu`/`is_featured`/
  // `featured_icon` only, while create/update responses add `display_order`)
  /** Show this category in the storefront navigation menu. */
  show_in_menu?: boolean
  /** Whether the category is currently featured on the storefront. */
  is_featured?: boolean
  /** Uploaded featured icon URL, `null` when none. */
  featured_icon?: string | null
  /** Display order for this category. */
  display_order?: number
  short_description_title?: string | null
  short_description?: string | null
  // END issue#148 block
}

export interface CategoryCreateRequest {
  name: string
  slug?: string
  description?: string | null
  parent?: number | null
  // BEGIN issue#148 block
  short_description_title?: string | null
  short_description?: string | null
  display_order?: number
  show_in_menu?: boolean
  // END issue#148 block
}

export interface CategoryUpdateRequest {
  name?: string
  slug?: string
  description?: string | null
  parent?: number | null
  // BEGIN issue#148 block
  short_description_title?: string | null
  short_description?: string | null
  display_order?: number
  show_in_menu?: boolean
  // END issue#148 block
}

export interface CategoryListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  parent?: number
  is_active?: boolean
  // BEGIN issue#148 block — menu/hierarchy filters of GET /categories/
  /** Filter by whether the category is shown in the storefront menu. */
  is_menu?: boolean
  /** Alias filter of the same menu flag. */
  show_in_menu?: boolean
  /** Filter by whether the category is a parent (root) or not. */
  is_parent?: boolean
  // END issue#148 block
}

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'

export interface ChartOfAccountList {
  id: number
  code: string
  name: string
  account_type: AccountType
  parent: string
  is_active: boolean
}

export interface ChartOfAccountOpeningTransactionSummary {
  id: number
  transaction_no: string | null
  transaction_date: string
}

export interface ChartOfAccountDetail {
  id: number
  parent: string
  created_by: string
  updated_by: string
  created_at: string
  updated_at: string
  is_active: boolean
  deleted_at: string | null
  code: string
  name: string
  account_type: AccountType
  description: string | null
  opening_balance?: string | null
  opening_date?: string | null
  opening_contra_account_id?: number | null
  opening_contra_account_name?: string | null
  opening_transaction?: ChartOfAccountOpeningTransactionSummary | null
}

export interface ChartOfAccountCreateUpdateResponse {
  id: number
  code: string
  name: string
  account_type: AccountType
  description: string | null
  parent: number | null
  is_active: boolean
  opening_balance?: string | null
  opening_date?: string | null
  opening_contra_account_id?: number | null
  opening_contra_account_name?: string | null
  opening_transaction?: ChartOfAccountOpeningTransactionSummary | null
}

export interface ChartOfAccountCreateRequest {
  code?: string
  name: string
  account_type: AccountType
  description?: string | null
  parent?: number | null
  is_active?: boolean
  opening_balance?: string | null
  opening_date?: string | null
  opening_contra_account_id?: number | null
}

export interface ChartOfAccountUpdateRequest {
  code?: string
  name?: string
  account_type?: AccountType
  description?: string | null
  parent?: number | null
  is_active?: boolean
}

export interface ChartOfAccountListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  parent?: number
  is_active?: boolean
  account_type?: AccountType
}

export type TransactionStatus = 'DRAFT' | 'POSTED'

export interface TransactionStatusOption {
  value: TransactionStatus
  label: string
}

export interface TransactionStatusListResponse {
  default: TransactionStatus
  statuses: TransactionStatusOption[]
}

export interface TransactionTypeOption {
  value: string
  label: string
}

export interface TransactionTypeListResponse {
  default: string
  types: TransactionTypeOption[]
}

export interface TransactionAccount {
  id: number
  code: string
  name: string
  account_type: AccountType
}

export interface TransactionAccountSummary {
  id: number
  code: string
  name: string
}

export interface AccountingTransactionLine {
  id: number
  account: TransactionAccount
  description: string | null
  debit_amount: string
  credit_amount: string
}

export interface AccountingTransactionLineRequest {
  account_id: number
  description?: string | null
  debit_amount?: string
  credit_amount?: string
}

export interface AccountingTransactionList {
  id: number
  transaction_no: string | null
  transaction_date: string
  transaction_datetime?: string
  transaction_type?: string
  reference: string | null
  description: string | null
  status?: TransactionStatus
  total_debit?: string
  total_credit?: string
  primary_debit_account?: TransactionAccountSummary | null
  primary_credit_account?: TransactionAccountSummary | null
  debit_line_count?: number
  credit_line_count?: number
  lines?: AccountingTransactionLine[]
}

export interface AccountingTransactionDetail extends AccountingTransactionList {
  lines: AccountingTransactionLine[]
  created_by: string
  updated_by: string
  created_at: string
  updated_at: string
  is_active: boolean
  deleted_at: string | null
  status: TransactionStatus
  total_debit: string
  total_credit: string
}

export interface AccountingTransactionCreateRequest {
  transaction_date: string
  reference?: string | null
  description?: string | null
  lines: AccountingTransactionLineRequest[]
}

export interface AccountingTransactionUpdateRequest {
  transaction_date?: string
  reference?: string | null
  description?: string | null
  lines?: AccountingTransactionLineRequest[]
}

export interface AccountingTransactionPostRequest {
  transaction_date: string
  reference?: string | null
  description?: string | null
}

export interface AccountingTransactionListParams {
  account?: number
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  status?: TransactionStatus
  transaction_date_min?: string
  transaction_date_max?: string
}

export type SupplierPaymentType = 'COD' | 'CREDIT' | 'PREPAID'

export interface SupplierList {
  id: number
  name: string
  contact_person: string | null
  phone: string | null
  email: string | null
  payment_type: SupplierPaymentType
  credit_days: number | null
  categories: string[]
}

export interface SupplierDetail {
  id: number
  categories: string[]
  created_by: string
  updated_by: string
  created_at: string
  updated_at: string
  is_active: boolean
  deleted_at: string | null
  name: string
  contact_person: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  payment_type: SupplierPaymentType
  credit_days: number | null
}

export interface SupplierCreateUpdateResponse {
  id: number
  name: string
  contact_person: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  payment_type: SupplierPaymentType
  credit_days: number | null
  categories: number[]
}

export interface SupplierCreateRequest {
  name: string
  contact_person?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  notes?: string | null
  payment_type: SupplierPaymentType
  credit_days?: number | null
  categories?: number[]
}

export interface SupplierUpdateRequest {
  name?: string
  contact_person?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  notes?: string | null
  payment_type?: SupplierPaymentType
  credit_days?: number | null
  categories?: number[]
}

export interface SupplierListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  payment_type?: SupplierPaymentType
  category?: number[]
}

export interface ProductVariantRequest {
  sku: string
  color?: string | null
  size?: string | null
}

export interface ProductImageRef {
  image?: string
  [key: string]: unknown
}

export interface ProductBrandRef {
  id?: number
  name?: string
}

export interface ProductList {
  id: number
  name: string
  category: string
  current_selling_price: string
  /** Real slug from the backend; the mapping falls back to a slugified name. */
  slug?: string
  description?: string
  short_description?: string
  brand?: string | ProductBrandRef | null
  images?: Array<string | ProductImageRef>
  default_image?: string | ProductImageRef | null
  image?: string | ProductImageRef | null
  /** What the customer pays (the effective price). */
  price?: string | number | null
  effective_price?: string | number | null
  /** Whole percent, rounded down; null without a discount. */
  discount_percent?: number | null
  discount_ends_at?: string | null
  is_on_sale?: boolean
  is_out_of_stock?: boolean
  is_upcoming?: boolean
  /** Short free text such as "1 Year"; empty when the product has none. */
  warranty?: string
  is_active?: boolean
}

export interface ProductDetail {
  id: number
  category: string
  price_histories: Array<{
    price: string
    changed_at: string
    changed_by: string
  }>
  created_at: string
  updated_at: string
  is_active: boolean
  deleted_at: string | null
  name: string
  current_selling_price: string
  created_by: number | null
  updated_by: number | null
  slug?: string
  description?: string
  short_description?: string
  brand?: string | ProductBrandRef | null
  images?: Array<string | ProductImageRef>
  default_image?: string | ProductImageRef | null
  image?: string | ProductImageRef | null
  price?: string | number | null
  effective_price?: string | number | null
  discount_percent?: number | null
  discount_ends_at?: string | null
  is_on_sale?: boolean
  is_out_of_stock?: boolean
  is_upcoming?: boolean
  warranty?: string
}

export interface ProductCreateUpdateResponse {
  id: number
  name: string
  category: number | null
  current_selling_price: string
  variants: Array<{
    id: number
    sku: string
    color: string | null
    size: string | null
  }>
}

export interface ProductCreateRequest {
  name: string
  category?: number | null
  current_selling_price: string
  variants?: ProductVariantRequest[]
}

export interface ProductUpdateRequest {
  name?: string
  category?: number | null
  current_selling_price?: string
  variants?: ProductVariantRequest[]
}

export interface ProductListParams {
  page?: number
  page_size?: number
  search?: string
  category?: number
}

export interface ProductVariantList {
  id: number
  product: string
  sku: string
  color: string | null
  size: string | null
  current_stock: number
}

export interface ProductVariantCreateRequest {
  product: number
  sku: string
  color?: string | null
  size?: string | null
}

export interface ProductVariantUpdateRequest {
  product?: number
  sku?: string
  color?: string | null
  size?: string | null
}

export interface ProductVariantListParams {
  page?: number
  page_size?: number
  search?: string
  product?: number
}

// ── Server-driven catalog (issue #94) ───────────────────────────
// BEGIN issue#94 block

/** A product's category as the backend embeds it (`categories` is M2M). */
export interface ProductCategoryRef {
  id: number
  name: string
  slug?: string
}

/**
 * Optional catalog fields a slim product payload may omit; the mapping
 * reads them defensively (see `src/stores/products.ts`).
 */
export interface ProductCatalogExtras {
  categories?: ProductCategoryRef[]
  /** Embedded review roll-up; the live list payload carries it. */
  average_rating?: number | null
  total_reviews?: number | null
}

/**
 * Storefront catalog query shared by `GET /api/v1/products/` and
 * `GET /api/v1/products/attribute-facets/`.
 *
 * `categories`/`brands` are ids sent comma-separated (the API reads the
 * plural `categories` parameter; the old singular `category` is ignored
 * by the backend). `attributes` maps an attribute slug to value slugs and
 * is serialised as `attr_<attribute-slug>=<value-slug>,<value-slug>`
 * (OR within one attribute, AND across attributes).
 */
export interface CatalogProductListParams extends Omit<ProductListParams, 'category'> {
  /** Category ids; the backend matches each category plus its descendants. */
  categories?: number[]
  /** Brand ids; the sentinel `0` matches products without a brand. */
  brands?: number[]
  is_zero?: boolean
  is_out_of_stock?: boolean
  is_upcoming?: boolean
  has_image?: boolean
  has_category?: boolean
  has_warranty?: boolean
  on_sale?: boolean
  /** Effective-price bounds. */
  min_price?: number
  max_price?: number
  campaign?: string
  attributes?: Record<string, string[]>
  /**
   * Server sort; one of `popularity`, `price_low`, `price_high`,
   * `rating`, `latest`, `name_asc`, `name_desc` (issue #157). Unknown
   * values fall back to the backend's default order.
   */
  ordering?: string
}

/** One selectable value of an attribute facet; `count` is disjunctive. */
export interface AttributeFacetValue {
  id: number
  value: string
  slug: string
  count: number
  selected: boolean
}

/** A `GET /api/v1/products/attribute-facets/` row (unpaginated array). */
export interface AttributeFacet {
  id: number
  name: string
  slug: string
  group: string
  unit: string
  values: AttributeFacetValue[]
}

/** A `GET /api/v1/categories/roots/` or `.../children/?ids=` row. */
export interface CategoryTreeNode {
  id: number
  slug: string
  name: string
  show_in_menu: boolean
  has_children: boolean
}

/** `GET /api/v1/categories/{id-or-slug}/price-range/`; `null` without products. */
export interface CategoryPriceRange {
  category_id: number
  min_price: string | number | null
  max_price: string | number | null
}

/** The catalog page envelope adds `total_pages`/`current_page` to the page shape. */
export interface CatalogPageResponse<T> extends PaginatedResponse<T> {
  total_pages?: number
  current_page?: number
}

// END issue#94 block

export type PurchaseStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED'

export interface PurchaseItemRequest {
  product_variant_id: number
  quantity: number
  unit_cost: string
}

export interface PurchaseList {
  id: number
  supplier: SupplierList | number
  account?: ChartOfAccountList | number | null
  account_id?: number | null
  purchase_date: string
  invoice_number: string | null
  status: PurchaseStatus
  total_amount: string
}

export interface PurchaseDetailItem {
  id: number
  product_variant: ProductVariantList
  quantity: number
  unit_cost: string
  line_total: string
}

export interface PurchaseDetail {
  id: number
  supplier: SupplierList | number
  account?: ChartOfAccountList | number | null
  account_id?: number | null
  items: PurchaseDetailItem[]
  created_at: string
  updated_at: string
  is_active: boolean
  deleted_at: string | null
  purchase_date: string
  invoice_number: string | null
  status: PurchaseStatus
  subtotal_amount: string
  discount_amount: string
  tax_amount: string
  total_amount: string
  notes: string | null
  created_by: number | null
  updated_by: number | null
}

export interface PurchaseCreateRequest {
  supplier: number
  account_id: number
  purchase_date: string
  invoice_number?: string | null
  discount_amount?: string
  tax_amount?: string
  notes?: string | null
  items: PurchaseItemRequest[]
}

export interface PurchaseUpdateRequest {
  supplier?: number
  account_id?: number
  purchase_date?: string
  invoice_number?: string | null
  discount_amount?: string
  tax_amount?: string
  notes?: string | null
  items?: PurchaseItemRequest[]
}

export interface PurchaseListParams {
  page?: number
  page_size?: number
  supplier?: number
  status?: PurchaseStatus
  purchase_date_min?: string
  purchase_date_max?: string
}

export type SaleStatus = string

/** Whether the cash for a Cash on Delivery sale has been collected (issue #145). */
export type SalePaymentStatus = 'UNPAID' | 'COLLECTED'

export interface SaleCustomer {
  id: number
  full_name: string
  email: string
  phone?: string | null
}

export interface SaleProductVariant {
  id: number
  product: string
  sku: string
  color: string | null
  size: string | null
}

export interface SaleAccount {
  id: number
  code: string
  name: string
  account_type: AccountType
}

export interface PaymentMethodAccount {
  id: number
  code: string | null
  name: string
  account_type: AccountType
}

export interface SalePaymentMethod {
  id: number
  code: string
  name: string
  description?: string | null
  is_active?: boolean
  sort_order?: number | null
  allow_account_override: boolean
  default_account_id?: number | null
  default_account?: SaleAccount | null
}

export interface SaleLinkedTransaction {
  id: number
  transaction_no: string | null
  transaction_type?: string | null
  status?: string | null
  reference?: string | null
}

export interface SaleItem {
  id: number
  product_variant: SaleProductVariant | null
  quantity: number
  unit_price: string
  line_total: string
  product_id?: number | null
  product_name?: string
  variant?: string | null
}

export interface SaleList {
  id: number | string
  customer: SaleCustomer | number | null
  payment_method?: SalePaymentMethod | string | null
  payment_method_id?: number | null
  account?: SaleAccount | number | null
  account_id?: number | null
  sale_date: string
  invoice_number: string | null
  status: SaleStatus
  total_amount: string
  accounting_transaction?: SaleLinkedTransaction | null
  return_transaction?: SaleLinkedTransaction | null
  created_at?: string
  order_number?: string | null
  customer_name?: string
  customer_email?: string | null
  channel?: string
  /** Issue #145: payment collection state for the mark-paid action. */
  payment_status?: SalePaymentStatus
}

export interface SaleDetail {
  id: number | string
  customer: SaleCustomer | number | null
  payment_method?: SalePaymentMethod | string | null
  payment_method_id?: number | null
  account?: SaleAccount | number | null
  account_id?: number | null
  items: SaleItem[]
  created_at: string
  updated_at: string
  sale_date: string
  invoice_number: string | null
  status: SaleStatus
  subtotal_amount: string
  discount_amount: string
  tax_amount: string
  total_amount: string
  notes: string | null
  accounting_transaction?: SaleLinkedTransaction | null
  return_transaction?: SaleLinkedTransaction | null
  order_number?: string | null
  customer_name?: string
  customer_email?: string | null
  customer_phone?: string | null
  channel?: string
  shipping_address?: string | null
  shipping_amount?: string
  tracking_number?: string | null
  /** Issue #145: payment collection state for the mark-paid action. */
  payment_status?: SalePaymentStatus
  /** Issue #145: accounting transaction created when COD cash was collected. */
  collection_transaction?: number | null
  /** Issue #145: next statuses the backend allows from the current one. */
  allowed_next_statuses?: SaleStatusOption[]
}

export interface SaleItemCreateRequest {
  product_variant_id: number
  quantity: number
  unit_price: string
  line_total: string
}

export interface SaleCreateRequest {
  customer: number
  payment_method_id?: number | null
  account_id?: number | null
  sale_date: string
  invoice_number?: string | null
  channel?: string
  discount_amount?: string
  tax_amount?: string
  notes?: string | null
  items: SaleItemCreateRequest[]
}

export interface SaleUpdateRequest {
  customer?: number
  payment_method_id?: number | null
  account_id?: number | null
  sale_date?: string
  invoice_number?: string | null
  channel?: string
  status?: SaleStatus
  discount_amount?: string
  tax_amount?: string
  notes?: string | null
  items?: SaleItemCreateRequest[]
}

export interface SaleDetailRequest {
  customer: number | CustomerProfileDetailRequest
  payment_method_id?: number | null
  account_id?: number | null
  items: SaleItemCreateRequest[]
  sale_date: string
  channel?: string
  is_active?: boolean
  deleted_at?: string | null
  invoice_number?: string | null
  status?: SaleStatus
  subtotal_amount?: string
  discount_amount?: string
  tax_amount?: string
  total_amount?: string
  notes?: string | null
  created_by?: number | null
  updated_by?: number | null
}

export interface SaleListParams {
  page?: number
  page_size?: number
  search?: string
  status?: SaleStatus
  customer?: number
  start_date?: string
  end_date?: string
  ordering?: string
  /** Issue #152: sales-channel filter (display-style value, e.g. `Website`). */
  channel?: string
}

export interface SaleChannelOption {
  value: string
  label: string
}

export interface SaleChannelsResponse {
  default: string
  channels: SaleChannelOption[]
}

export interface SaleStatusOption {
  value: string
  label: string
}

export interface PaymentMethodListItem extends SalePaymentMethod {}

export interface PaymentMethodDetail {
  id: number
  code: string
  name: string
  description: string | null
  is_active: boolean
  sort_order: number | null
  allow_account_override: boolean
  default_account: PaymentMethodAccount | null
  created_by: string
  updated_by: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface PaymentMethodCreateUpdateRequest {
  code: string
  name: string
  description?: string | null
  is_active?: boolean
  sort_order?: number | null
  allow_account_override?: boolean
  default_account_id?: number | null
}

export interface PaymentMethodCreateUpdateResponse {
  id: number
  code: string
  name: string
  description: string | null
  is_active: boolean
  sort_order: number | null
  allow_account_override: boolean
  default_account_id: number | null
}

export interface PaymentMethodListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  is_active?: boolean
  allow_account_override?: boolean
}

export interface SaleStatusesResponse {
  default: string
  statuses: SaleStatusOption[]
  transitions: Record<string, string[]>
}

// ── Sales campaigns ─────────────────────────────────────────────
// (one delimited block for the campaigns domain; see src/api/campaigns.ts)

export type CampaignState = 'DRAFT' | 'PUBLISHED' | 'CANCELLED'

/** Computed by the backend clock and always read from its response, never derived client-side. */
export type CampaignPhase = 'DRAFT' | 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED'

export type CampaignDiscountType = 'FLAT' | 'PERCENTAGE'

export type CampaignSelectionKind = 'PRODUCT' | 'CATEGORY' | 'BRAND' | 'EXCLUDE_PRODUCT'

export type CampaignSkipReason = 'UPCOMING' | 'OUT_OF_STOCK' | 'AMOUNT_NOT_BELOW_PRICE' | 'IN_OTHER_CAMPAIGN'

/** One live campaign in `GET /api/v1/campaigns/public/live/`. */
export interface CampaignPublicSummary {
  id: number
  name: string
  slug: string
  start_at: string | null
  ends_at: string | null
}

export interface CampaignPublicPageRef {
  id: number
  title: string
  slug: string
  path: string
}

/** `GET /api/v1/campaigns/public/{slug}/`; 404 before the start and after the end/cancel. */
export interface CampaignPublicDetail extends CampaignPublicSummary {
  description: string
  discount_type: CampaignDiscountType
  discount_value: string
  cms_page: CampaignPublicPageRef | null
  banner_ids: number[]
  /** The backend clock when the page was rendered; the countdown is measured from it. */
  server_time: string
}

export interface CampaignBannerRef {
  id: number
  title: string
  /** Placement id (integer per the schema). */
  placement: number
}

export interface CampaignPageRef {
  id: number
  title: string
  slug: string
}

export interface CampaignSelection {
  id: number
  kind: CampaignSelectionKind
  product: number | null
  product_name: string | null
  category: number | null
  category_name: string | null
  brand: number | null
  brand_name: string | null
  include_descendants: boolean
  override_type: '' | CampaignDiscountType
  override_value: string | null
}

/** Staff list row (`GET /api/v1/campaigns/`). */
export interface CampaignList {
  id: number
  name: string
  slug: string
  state: CampaignState
  phase: CampaignPhase
  start_at: string | null
  end_at: string | null
  discount_type: CampaignDiscountType
  discount_value: string
  product_count: number
  discounted_count: number
  created_at: string
  updated_at: string
}

export interface CampaignDetail extends CampaignList {
  description: string
  note: string
  banners: CampaignBannerRef[]
  cms_page: CampaignPageRef | null
  selections: CampaignSelection[]
  published_at: string | null
  published_by: number | null
  cancelled_at: string | null
  cancelled_by: number | null
}

/** A product kept out of a campaign (a preview skip or a `left_out` row). */
export interface CampaignSkippedProduct {
  product_id: number
  product_name: string
  reason: CampaignSkipReason
  campaign_id: number | null
  campaign_name: string
}

/** A refused date change lists the clashing products in `errors.conflicts` (400). */
export type CampaignConflict = Omit<CampaignSkippedProduct, 'reason'>

export interface CampaignPreviewResult {
  matched_count: number
  discounted_count: number
  skipped_count: number
  skipped: CampaignSkippedProduct[]
  /** False when the campaign has no dates yet, so overlaps could not be checked. */
  dates_checked: boolean
}

/** `PATCH` answers with the detail plus the products another campaign kept out. */
export interface CampaignUpdateResult extends CampaignDetail {
  left_out: CampaignSkippedProduct[]
}

export interface CampaignPublishResult {
  campaign: CampaignDetail
  product_count: number
  discounted_count: number
  left_out: CampaignSkippedProduct[]
}

export interface CampaignSelectionRequest {
  kind: CampaignSelectionKind
  product?: number | null
  category?: number | null
  brand?: number | null
  include_descendants?: boolean
  override_type?: '' | CampaignDiscountType
  override_value?: number | string | null
}

export interface CampaignCreateRequest {
  name: string
  slug?: string
  description?: string
  note?: string
  discount_type: CampaignDiscountType
  discount_value: number | string
  start_at?: string | null
  end_at?: string | null
  banners?: number[]
  cms_page?: number | null
  selections?: CampaignSelectionRequest[]
}

/** `PATCH` of a live campaign accepts only `name`, `description`, `note`, `banners`, `cms_page` and `end_at`. */
export type CampaignUpdateRequest = Partial<CampaignCreateRequest>

export interface CampaignListParams {
  page?: number
  page_size?: number
  search?: string
  phase?: CampaignPhase
  state?: CampaignState
  ordering?: string
}

/** The products list with the `campaign` filter (`?campaign=<slug>`, live campaigns only). */
export interface CampaignProductListParams extends ProductListParams {
  campaign?: string
}

// ─── Product images (issue #92) ─────────────────────────────────────────────
// One block: the `product-images` surface (gallery per product, upload /
// bulk-upload, set-default, reorder, replace, delete and optimize).

/** Product identity embedded in a gallery row. */
export interface ProductImageProductSummary {
  id: number
  name: string
  slug: string
}

export interface ProductImageDimensions {
  width: number
  height: number
}

/** Shared shape of a gallery row (`ProductImageListSerializer`) and the fuller detail payload. */
export interface ProductImage {
  id: number
  image: string
  image_small: string | null
  image_medium: string | null
  alt_text: string | null
  display_order: number
  is_default: boolean
  width: number
  height: number
  created_at: string
  /** Product summary in list rows; the product name string in detail rows. */
  product?: string | ProductImageProductSummary
}

/** A gallery row from `GET /products/{id}/product-images/` and the library list. */
export interface ProductImageList extends ProductImage {
  product: ProductImageProductSummary
}

/** Detail payload from retrieve/upload/replace/set-default; `product` is the product name. */
export interface ProductImageDetail extends ProductImage {
  product: string
  is_active: boolean
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export interface ProductImageListParams {
  /** Comma-separated product IDs and/or slugs. */
  products?: string
  is_high_resolution?: boolean
  is_ratio_mismatch?: boolean
  page?: number
  page_size?: number
}

/** Multipart upload fields for `POST /product-images/`. */
export interface ProductImageUploadRequest {
  product: number
  image: File
  alt_text?: string
  display_order?: number
  is_default?: boolean
}

/** One indexed item of `POST /product-images/bulk-upload/` (`images[i][image]`, …). */
export interface ProductImageBulkUploadItem {
  image: File
  alt_text?: string
  display_order?: number
  is_default?: boolean
}

/** JSON `PATCH` metadata update; `is_default: true` also unsets the previous default. */
export interface ProductImageUpdateRequest {
  alt_text?: string
  display_order?: number
  is_default?: boolean
}

export interface ProductImageOptimization {
  optimized: boolean
  message?: string
  original_dimensions: ProductImageDimensions
  optimized_dimensions: ProductImageDimensions
  original_size: number
  optimized_size: number
}

export type ProductImageOptimizationStatus = 'optimized' | 'skipped' | 'failed' | 'not_found'

export interface ProductImageBulkOptimizationEntry {
  id: number
  status: ProductImageOptimizationStatus
  message?: string
  original_dimensions?: ProductImageDimensions
  optimized_dimensions?: ProductImageDimensions
  original_size?: number
  optimized_size?: number
  optimized?: boolean
}

export interface ProductImageBulkOptimization {
  total: number
  optimized: number
  skipped: number
  failed: number
  not_found: number
  results: ProductImageBulkOptimizationEntry[]
}

export interface ProductImageBulkOptimizationRun {
  run_id: string
  queued: number
}

export interface ProductImageBulkOptimizationStatus {
  run_id: string
  total: number
  processed: number
  optimized: number
  skipped: number
  failed: number
  not_found: number
  completed: boolean
  results: ProductImageBulkOptimizationEntry[]
}

/** Accepted with `202`; poll the status endpoint with the returned `run_id`. */
export interface ProductImageResolutionRecalc {
  run_id: string
  queued: number
  batches: number
}

export interface ProductImageResolutionRecalcStatus {
  run_id: string
  total: number
  processed: number
  updated: number
  failed: number
  completed: boolean
}

export interface ProductImageSummary {
  total_products: number
  total_product_images: number
  high_resolution_images: number
  ratio_mismatch_images: number
}
// ─── End product images (issue #92) ─────────────────────────────────────────
// ── Public order tracking (issue#93) ────────────────────────────
// (one delimited block for the public track-by-invoice endpoint; see src/api/orders.ts)

export interface TrackedOrderItem {
  product_name: string
  variant_name: string | null
  sku: string | null
  quantity: number
  unit_price: string | number
  line_total: string | number
}

/** Shipping method as snapshotted onto the sale when it was placed. */
export interface TrackedShippingMethodSnapshot {
  name?: string | null
  code?: string | null
}

/** `GET /api/v1/sales/track/{invoice_number}/` — public, whitelisted fields only. */
export interface TrackedOrder {
  invoice_number: string
  sale_date: string
  created_at: string
  status: string
  status_label: string
  subtotal_amount: string | number
  discount_amount: string | number
  tax_amount: string | number
  shipping_amount: string | number
  total_amount: string | number
  shipping_method_snapshot: TrackedShippingMethodSnapshot | string | null
  items: TrackedOrderItem[]
}

// ── End public order tracking (issue#93) ─────────────────────────

export interface ApiError {
  message: string
  status: number
  data?: unknown
}

// ── Banners & CMS pages ─────────────────────────────────────────
// (one delimited block for the campaign link pickers; see
// src/api/banners.ts and src/api/cms.ts)

/** Staff row of `GET /api/v1/banners/`. */
export interface Banner {
  id: number
  /** Placement id. */
  placement: number
  title: string
  subtitle: string
  image: string
  mobile_image: string | null
  cta_text: string
  cta_url: string
  display_order: number
  is_active: boolean
  start_at: string | null
  end_at: string | null
  deleted_at: string | null
  created_by: number | null
  updated_by: number | null
  created_at: string
  updated_at: string
}

/** Row of `GET /api/v1/banners/available/` — a banner not yet used by a campaign. */
export interface BannerStorefront {
  id: number
  title: string
  subtitle: string
  image: string
  mobile_image: string | null
  cta_text: string
  cta_url: string
  display_order: number
}

/** Row of `GET /api/v1/placements/` — where on the storefront a banner shows. */
export interface BannerPlacement {
  id: number
  name: string
  code: string
  description: string
  is_active: boolean
  deleted_at: string | null
  created_at: string
  updated_at: string
}

/**
 * `POST /api/v1/banners/` — sent as `multipart/form-data` because the image
 * fields are files; `placement` and `image` are required.
 */
export interface BannerCreateRequest {
  placement: number
  image: File
  title?: string
  subtitle?: string
  mobile_image?: File
  cta_text?: string
  cta_url?: string
  display_order?: number
  is_active?: boolean
  start_at?: string | null
  end_at?: string | null
}

/** `PATCH /api/v1/banners/{id}/`, also multipart; omitted fields keep their stored value. */
export type BannerUpdateRequest = Partial<BannerCreateRequest>

export interface BannerPlacementRequest {
  name: string
  code: string
  description?: string
  is_active?: boolean
}

export interface BannerReorderItem {
  id: number
  display_order: number
}

/** `POST /api/v1/banners/reorder/` — the new order of one placement's banners. */
export interface BannerReorderRequest {
  placement: number
  banners: BannerReorderItem[]
}

export interface BannerReorderResponse {
  detail: string
}

export interface BannerListParams {
  page?: number
  page_size?: number
  search?: string
  is_active?: boolean
  placement?: number
  placement_code?: string
}

export interface PlacementListParams {
  page?: number
  page_size?: number
  search?: string
  is_active?: boolean
}

/** Staff row of `GET /api/v1/cms/pages/` (drafts included; needs `view_cmspage`). */
export interface CmsPageListRow {
  id: number
  title: string
  slug: string
  url_path: string
  template_key: string
  live: boolean
  has_unpublished_changes: boolean
  archived_at: string | null
  last_published_at: string | null
}

/** A CMS page row (published) as the campaign `cms_page` picker shows it. */
export interface CmsPageSummary {
  id: number
  title: string
  slug: string
  /** Resolved tree path — `url_path` on the staff rows, `path` on the public ones. */
  path: string
}

export interface CmsPageListParams {
  page?: number
  page_size?: number
  search?: string
}
// ── Banner public display (issue #117) ──────────────────────────
// (one delimited block: the storefront's view of `GET /api/v1/banners/`
// rows — the home strip and the campaign landing; see src/api/banners.ts)

/**
 * A banner row as the storefront renders it: the image pair plus the
 * title/subtitle/CTA copy. `is_active`/`start_at`/`end_at` are optional
 * because a slim public serializer may omit them; a missing flag then means
 * "active" and a missing date "unbounded", which is how the display filter
 * in `src/components/home/HomeBannerStrip.vue` reads them.
 */
export interface BannerDisplay {
  id: number
  title: string
  subtitle: string
  image: string
  mobile_image: string | null
  cta_text: string
  cta_url: string
  display_order: number
  is_active?: boolean
  start_at?: string | null
  end_at?: string | null
  /** Placement id (the fuller rows carry it; slim rows may omit it). */
  placement?: number
}
// ── End banner public display (issue #117) ──────────────────────

// ── Account verification & contact preferences (issue #95) ──────
// (one delimited block for the email/phone verification endpoints —
// src/api/verification.ts — and the promotional-SMS preference,
// which lives with the customer API in src/api/customers.ts)

export interface EmailVerificationStatus {
  /** `null` when the account has no email address. */
  email: string | null
  email_verified: boolean
}

export interface PhoneVerificationStatus {
  /** `null` when the account has no phone number. */
  phone: string | null
  phone_verified: boolean
}

/** Confirms the latest code sent to the account's phone. */
export interface PhoneVerificationConfirmRequest {
  /** The 6-digit code from the verification SMS. */
  code: string
}

/** The verification POSTs answer with a simple message envelope. */
export interface VerificationMessageResponse {
  message?: string
}

/** The signed-in customer's own promotional-SMS preference. */
export interface SmsMarketingPreferences {
  sms_marketing_opt_out: boolean
  /** ISO timestamp of the last change; `null` when never changed. */
  sms_marketing_changed_at: string | null
  /** `CUSTOMER` or `STAFF`; `''` when never changed. */
  sms_marketing_changed_by: 'CUSTOMER' | 'STAFF' | ''
}

export interface SmsMarketingPreferencesUpdate {
  sms_marketing_opt_out: boolean
}
// ── End account verification & contact preferences (issue #95) ──
// ── CMS content suite (issues #108–#115) ─────────────────────────
// (one delimited block for the whole CMS surface — src/api/cms.ts:
// public pages/navigation/sitemap/preview, staff pages + composition
// rows + revisions + lifecycle, global sections, navigation menus,
// media, redirects and audit logs. Shapes pinned against the deployed
// OpenAPI schema at /schema/; see the notes in src/api/cms.ts.)

/** One entry of a section `content` list: a single Wagtail block. */
export interface CmsSectionBlock {
  type: string
  value: unknown
}

/**
 * A composition row as the page detail and the preview resolve it:
 * `global` rows carry the referenced section's blocks, `local` rows
 * their own inline block.
 */
export interface CmsResolvedSectionRow {
  name: string
  source: 'global' | 'local'
  global_section: number | null
  content: Array<Record<string, unknown>> | null
}

export type CmsTemplateKey = 'blank' | 'landing' | 'about' | 'contact' | 'campaign'

/** Read shape of one page composition row (`CmsPageSection`). */
export interface CmsPageSectionRow {
  id: number
  name: string
  /** Set when the row points at a global section instead of inline content. */
  global_section: number | null
  /** Exactly one section block; `null` for global-section rows. */
  content: CmsSectionBlock[] | null
  archived_at: string | null
  sort_order: number | null
}

/** Write shape of one composition row; create needs exactly one of `global_section`/`content`. */
export interface CmsPageSectionWriteRequest {
  name?: string
  global_section?: number | null
  content?: CmsSectionBlock[] | null
  archived?: boolean
  base_revision_id?: number | null
}

/** `PUT /api/v1/cms/pages/{id}/sections/reorder/` — the new order of the row ids. */
export interface CmsPageSectionReorderRequest {
  order: number[]
  base_revision_id?: number | null
}

/** Row of `GET /api/v1/cms/pages/{id}/revisions/`. */
export interface CmsPageRevision {
  id: number
  created_at: string
  user: string
}

/**
 * Staff page detail (`GET /api/v1/cms/pages/{id}/`). The composition is read
 * here: `GET /pages/{id}/sections/` does not exist (that route is the
 * POST-only "add section" action).
 */
export interface CmsPageDetail {
  id: number
  title: string
  slug: string
  url_path: string
  template_key: CmsTemplateKey
  live: boolean
  has_unpublished_changes: boolean
  archived_at: string | null
  last_published_at: string | null
  draft_title: string
  seo_title: string
  seo_description: string
  meta_keywords: string
  og_title: string
  og_description: string
  /** Media image id. */
  og_image: number | null
  canonical_url: string
  seo_noindex: boolean
  seo_nofollow: boolean
  first_published_at: string | null
  latest_revision_created_at: string | null
  latest_revision_id: number | null
  owner: number | null
  go_live_at: string | null
  expire_at: string | null
  expired: boolean
  sections: CmsPageSectionRow[]
}

/** `POST /api/v1/cms/pages/`; `title` and `slug` are required. */
export interface CmsPageCreateRequest {
  title: string
  slug: string
  parent?: number | null
  template_key?: CmsTemplateKey
  seo_title?: string
  seo_description?: string
  meta_keywords?: string
  og_title?: string
  og_description?: string
  og_image?: number | null
  canonical_url?: string
  seo_noindex?: boolean
  seo_nofollow?: boolean
  sections?: CmsPageSectionWriteRequest[]
}

/** `PATCH /api/v1/cms/pages/{id}/` (the route also accepts PUT). */
export interface CmsPageUpdateRequest {
  title?: string
  slug?: string
  parent?: number | null
  template_key?: CmsTemplateKey
  seo_title?: string
  seo_description?: string
  meta_keywords?: string
  og_title?: string
  og_description?: string
  og_image?: number | null
  canonical_url?: string
  seo_noindex?: boolean
  seo_nofollow?: boolean
  sections?: CmsPageSectionWriteRequest[]
  /** Optimistic-concurrency check against the revision the edit was based on. */
  base_revision_id?: number | null
}

export interface CmsPagePublishRequest {
  revision_id?: number | null
  go_live_at?: string | null
  expire_at?: string | null
}

/** `POST /api/v1/cms/pages/{id}/rollback/` — the revision to restore. */
export interface CmsPageRollbackRequest {
  revision_id: number
}

export interface CmsPagePreviewTokenRequest {
  revision_id?: number | null
}

export interface CmsPagePreviewToken {
  token: string
  revision_id: number
  expires_in: number
}

/** Published page + resolved composition (`GET /api/v1/cms/public/pages/?path=`/`?slug=`). */
export interface CmsPublicPage {
  id: number
  title: string
  slug: string
  path: string
  template_key: string
  seo_title: string
  seo_description: string
  meta_keywords: string
  og_title: string
  og_description: string
  og_image: number | null
  canonical_url: string
  seo_noindex: boolean
  seo_nofollow: boolean
  sections: CmsResolvedSectionRow[]
}

/** Row of `GET /api/v1/cms/public/sitemap/`. */
export interface CmsSitemapEntry {
  id: number
  title: string
  slug: string
  path: string
  seo_noindex: boolean
  lastmod: string
}

/** One node of `GET /api/v1/cms/public/navigation/{key}/` (nested tree). */
export interface CmsPublicNavNode {
  id: number
  label: string
  slug: string | null
  url: string
  open_in_new_tab: boolean
  children: CmsPublicNavNode[]
}

/** A previewed revision's content (`GET /api/v1/cms/public/preview/{token}/`). */
export interface CmsPreviewPage {
  id: number
  title: string
  slug: string
  path: string | null
  template_key: string
  seo_title: string
  seo_description: string
  meta_keywords: string
  og_title: string
  og_description: string
  canonical_url: string
  seo_noindex: boolean
  seo_nofollow: boolean
  sections: CmsResolvedSectionRow[]
}

export type CmsSectionType =
  | 'hero_banner'
  | 'rich_text'
  | 'heading'
  | 'paragraph'
  | 'image_with_text'
  | 'image_gallery'
  | 'video'
  | 'product_collection'
  | 'product_slider'
  | 'category_collection'
  | 'brand_collection'
  | 'testimonials'
  | 'faq'
  | 'statistics'
  | 'call_to_action'
  | 'promotional_banner'
  | 'features'
  | 'announcement_marquee'
  | 'contact_information'
  | 'embed'

/** Global (reusable) section — `GET /api/v1/cms/sections/{id}/`. */
export interface CmsGlobalSection {
  id: number
  name: string
  section_type: CmsSectionType
  content: CmsSectionBlock[]
  live: boolean
  has_unpublished_changes: boolean
  first_published_at: string | null
  last_published_at: string | null
  go_live_at: string | null
  expire_at: string | null
  expired: boolean
  archived_at: string | null
  latest_revision_id: number | null
  created_at: string
  updated_at: string
  created_by: string
  updated_by: string
}

/** Row of `GET /api/v1/cms/sections/` (global sections list). */
export interface CmsGlobalSectionListRow {
  id: number
  name: string
  section_type: CmsSectionType
  live: boolean
  has_unpublished_changes: boolean
  archived_at: string | null
  updated_at: string
}

export interface CmsGlobalSectionCreateRequest {
  name: string
  section_type: CmsSectionType
  content: CmsSectionBlock[]
}

export interface CmsGlobalSectionUpdateRequest {
  name?: string
  content?: CmsSectionBlock[]
  base_revision_id?: number | null
}

/** Row of `GET /api/v1/cms/section-types/` — `content` is the free-form block schema. */
export interface CmsSectionTypeMeta {
  type: string
  label: string
  content: unknown
}

/** Row of `GET /api/v1/cms/sections/{id}/references/` — where a global section is used. */
export interface CmsSectionReference {
  model: string | null
  object_id: string
  object: string | null
  fields: string[]
}

export interface CmsSectionPublishRequest {
  revision_id?: number | null
  go_live_at?: string | null
  expire_at?: string | null
}

export interface CmsSectionRollbackRequest {
  revision_id: number
}

export interface CmsSectionPreviewTokenRequest {
  revision_id?: number | null
}

export interface CmsSectionPreviewToken {
  token: string
  revision_id: number
  expires_in: number
}

export type CmsNavLinkType = 'PAGE' | 'EXTERNAL'

export interface CmsNavigationMenu {
  id: number
  name: string
  key: string
  is_active: boolean
}

export interface CmsNavigationMenuItem {
  id: number
  menu: number
  parent: number | null
  label: string
  link_type: CmsNavLinkType
  /** Page id for `PAGE` links. */
  page: number | null
  external_url: string
  is_visible: boolean
  open_in_new_tab: boolean
  sort_order: number
}

export interface CmsNavigationMenuDetail extends CmsNavigationMenu {
  created_at: string
  updated_at: string
  items: CmsNavigationMenuItem[]
}

/** `POST /api/v1/cms/navigation/`; `is_active` is not writable. */
export interface CmsNavigationMenuRequest {
  name: string
  key: string
}

export interface CmsNavigationItemRequest {
  label: string
  link_type: CmsNavLinkType
  parent?: number | null
  page?: number | null
  external_url?: string
  is_visible?: boolean
  open_in_new_tab?: boolean
}

export type CmsNavigationItemUpdateRequest = Partial<CmsNavigationItemRequest>

/** `PUT /api/v1/cms/navigation/{id}/items/reorder/` — new order of the children of `parent`. */
export interface CmsNavigationItemReorderRequest {
  parent: number | null
  order: number[]
}

export interface CmsImage {
  id: number
  title: string
  alt_text: string
  image: string
  width: number
  height: number
  created_at: string
  file_size: number | null
  uploaded_by_user: string
}

/** Row of `GET /api/v1/cms/media/images/` (no `file_size`/uploader on the list). */
export interface CmsImageListRow {
  id: number
  title: string
  alt_text: string
  image: string
  width: number
  height: number
  created_at: string
}

export interface CmsImageCreateRequest {
  image: File
  title?: string
  alt_text?: string
}

export type CmsImageUpdateRequest = Partial<Omit<CmsImageCreateRequest, 'image'>> & { image?: File }

export interface CmsDocument {
  id: number
  title: string
  file: string
  created_at: string
  file_size: number | null
  uploaded_by_user: string
}

export interface CmsDocumentListRow {
  id: number
  title: string
  file: string
  created_at: string
}

export interface CmsDocumentCreateRequest {
  file: File
  title?: string
}

export type CmsDocumentUpdateRequest = Partial<Omit<CmsDocumentCreateRequest, 'file'>> & { file?: File }

/** `GET /api/v1/cms/media-config/` — upload limits; extension lists are free-form. */
export interface CmsMediaConfig {
  max_image_upload_size: number
  max_image_pixels: number
  allowed_image_extensions: unknown
  max_document_upload_size: number
  allowed_document_extensions: unknown
  updated_at: string
}

/** Row of `GET /api/v1/cms/redirects/` — read-only (the API exposes no write route). */
export interface CmsRedirect {
  id: number
  old_path: string
  current_path: string | null
  is_permanent: boolean
  automatically_created: boolean
  created_at: string | null
}

export interface CmsRedirectResolve {
  path: string
}

export interface CmsAuditLogEntry {
  actor: string | null
  actor_id: number | null
  action: string
  model: string
  object_id: string | null
  object: string | null
  timestamp: string
  data: unknown
}

export interface CmsStaffPageListParams {
  page?: number
  page_size?: number
  search?: string
}

export interface CmsPublicPageParams {
  path?: string
  slug?: string
  page?: number
  page_size?: number
}

export interface CmsPagedListParams {
  page?: number
  page_size?: number
}
// ── End CMS content suite (issues #108–#115) ─────────────────────

// ── CMS audit log (issue #176) ─────────────────────────────────
// BEGIN issue#176 block
// One delimited block: the audit-log viewer's list query
// (src/api/cms.ts `cmsAuditApi`, `GET /api/v1/cms/audit-logs/`). The
// image-health surface needs no new contracts — it reuses the
// product-images block above (`ProductImageSummary`, `ProductImageList`,
// `ProductImageResolutionRecalc(Status)`).

/**
 * `content_type` filter keys of the audit endpoint — the lowercase
 * `ContentType.model` keys of `CMS_AUDIT_CONTENT_TYPES` (`cmspage`,
 * `cmssection`, `cmsnavigationmenu`, `cmsnavigationitem`, wagtail `image`,
 * `document`, `cmsmediaconfig`).
 */
export type CmsAuditContentTypeKey =
  | 'cmspage'
  | 'cmssection'
  | 'cmsnavigationmenu'
  | 'cmsnavigationitem'
  | 'image'
  | 'document'
  | 'cmsmediaconfig'

/** `GET /api/v1/cms/audit-logs/` query (server filters + pagination). */
export interface CmsAuditLogListParams {
  page?: number
  page_size?: number
  /** ISO 8601 window start (default 90 days back; clamped to 365 days). */
  start_date?: string
  /** ISO 8601 window end (default now). */
  end_date?: string
  /** Exact Wagtail log action string, e.g. `wagtail.edit`. */
  action?: string
  content_type?: CmsAuditContentTypeKey
}
// ── End CMS audit log (issue #176) ──────────────────────────────

// ── Blog (issue #104) ─────────────────────────────────────────
// BEGIN issue#104 block
// One delimited block for the blog surface — src/api/blog.ts.

export type BlogPostStatus = 'DRAFT' | 'PUBLISHED'

/** Category summary nested in blog payloads (the shared `Category` tree). */
export interface BlogCategoryRef {
  id: number
  name: string
  slug: string
}

/** Tag summary nested in blog payloads. */
export interface BlogTagRef {
  id: number
  name: string
  slug: string
}

/** Row of `GET /api/v1/blog/posts/` (`BlogPostListSerializer`). */
export interface BlogPostListItem {
  id: number
  title: string
  slug: string
  summary: string
  /** Preview for list cards: the summary, or the start of the content. */
  card_summary: string
  status: BlogPostStatus
  published_at: string | null
  /** Absolute cover-image URL; `null` when the post has none. */
  featured_image: string | null
  featured_image_alt_text: string
  categories: BlogCategoryRef[]
  created_at: string
}

/**
 * `GET /api/v1/blog/posts/{id|slug}/` (`BlogPostDetailSerializer`).
 * Tags are not embedded — they come from `GET .../posts/{id}/tags/`.
 */
export interface BlogPostDetail {
  id: number
  title: string
  slug: string
  summary: string
  /** Post body as HTML. */
  content: string
  status: BlogPostStatus
  published_at: string | null
  featured_image: string | null
  featured_image_alt_text: string
  categories: BlogCategoryRef[]
  seo_title: string
  seo_description: string
  seo_focus_keyword: string
  seo_noindex: boolean
  seo_nofollow: boolean
  view_count: number
  legacy_id: number | null
  is_active: boolean
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

/**
 * Write body of `POST /api/v1/blog/posts/` and `PATCH .../posts/{id}/`.
 * `slug`/`status`/`published_at` are never accepted: the slug is generated
 * from the title and publishing is its own operation.
 */
export interface BlogPostWriteRequest {
  title: string
  summary?: string
  content?: string
  /** Author user id. */
  author?: number | null
  /**
   * Cover image. A `File` is sent as `multipart/form-data` (the shared JSON
   * client cannot upload files); any other value goes as JSON.
   */
  featured_image?: File | string | null
  featured_image_alt_text?: string
  /** Category ids (replaces the set on update). */
  categories?: number[]
  /** Tag ids (replaces the set on update). */
  tags?: number[]
  seo_title?: string
  seo_description?: string
  seo_focus_keyword?: string
  seo_noindex?: boolean
  seo_nofollow?: boolean
}

/** Query of `GET /api/v1/blog/posts/` (`BlogPostFilter` + search/ordering). */
export interface BlogPostListParams {
  page?: number
  page_size?: number
  search?: string
  status?: BlogPostStatus
  category?: number
  /** Comma-separated category ids. */
  categories?: string
  category_slug?: string
  tag?: number
  tag_slug?: string
  author?: number
  published_after?: string
  published_before?: string
  ordering?: string
}

/** Row of `GET /api/v1/blog/posts/categories/` (published posts counted). */
export interface BlogCategoryCount extends BlogCategoryRef {
  blog_post_count: number
}

/** Row of `GET /api/v1/blog/posts/most-viewed/` (`name` is the post title). */
export interface BlogMostViewedPost {
  id: number
  slug: string
  name: string
  view_count: number
}

/** Row of `GET /api/v1/blog/tags/` (`BlogTagListSerializer`). */
export interface BlogTagListItem {
  id: number
  name: string
  slug: string
  is_active: boolean
  created_at: string
}

/** Tag detail (`BlogTagDetailSerializer`); create/update answer with it too. */
export interface BlogTagDetail {
  id: number
  name: string
  slug: string
  legacy_id: number | null
  is_active: boolean
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

/** Write body of `POST /api/v1/blog/tags/` and `PATCH .../tags/{id}/`. */
export interface BlogTagWriteRequest {
  name: string
}

/** Query of `GET /api/v1/blog/tags/` (`BlogTagFilter` + search/ordering). */
export interface BlogTagListParams {
  page?: number
  page_size?: number
  search?: string
  is_active?: boolean
  no_blog_post?: boolean
  /** `true`: names failing today's name rule (migrated data). */
  inappropriate?: boolean
  ordering?: string
}

/** Row of `GET /api/v1/blog/tags/counts/`. */
export interface BlogTagCount extends BlogTagRef {
  blog_post_count: number
}

/** One tag rewritten by `POST /api/v1/blog/tags/{id}/fix-name/`. */
export interface BlogTagFixedName {
  id: number
  old_name: string
  new_name: string
}

/** One tag a `fix-names` run left untouched, and why. */
export interface BlogTagSkippedName {
  id: number
  name: string
  reason: string
}

/** One id or slug a scoped `fix-names` run could not match to a tag. */
export interface BlogTagNameNotFound {
  identifier: string
  type: 'id' | 'slug'
}

/** Summary of a bulk `POST /api/v1/blog/tags/fix-names/` run. */
export interface BlogTagFixNamesResult {
  fixed: BlogTagFixedName[]
  skipped: BlogTagSkippedName[]
  not_found: BlogTagNameNotFound[]
}

/** Body of `POST /api/v1/blog/posts/{id}/categories/` (add). */
export interface BlogPostCategoriesAddRequest {
  category_ids: number[]
}

/** Body of `POST /api/v1/blog/posts/{id}/tags/add/` (add). */
export interface BlogPostTagsAddRequest {
  tag_ids: number[]
}

/**
 * The blog list endpoints answer with the backend's numbered page envelope:
 * `PaginatedResponse` plus `total_pages`/`current_page` for the pagers.
 */
export interface BlogPageResponse<T> extends PaginatedResponse<T> {
  total_pages: number
  current_page: number
}
// END issue#104 block

// ── Wishlist (issue #107) ──────────────────────────────────────
// BEGIN issue#107 wishlist block
// One delimited block for the wishlist surface — src/api/wishlist.ts.

/** Row of `GET /api/v1/wishlists/` — one wishlist line of the signed-in customer. */
export interface WishlistItem {
  /** Wishlist row id (removal is by row id, not by product id). */
  id: number
  product: ProductList
  created_at: string
}

/** Body of `POST /api/v1/wishlists/`; re-adding a product is idempotent. */
export interface WishlistAddRequest {
  product: number
}
// END issue#107 wishlist block

// ── Email verification confirm (issue #107) ────────────────────
// BEGIN issue#107 verify-email block
/** Body of `POST /api/v1/auth/email-verification/confirm/` (the emailed link). */
export interface EmailVerificationConfirmRequest {
  token: string
}
// END issue#107 verify-email block

// ── Email marketing admin (issue#109) ───────────────────────────
// One delimited block per marketing topic: the shared message-campaign
// primitives live here, and the SMS block (issue#111) and the marketing
// data block (issue#113) build on them.

/** `audience_type` of a message campaign: all customers, picked customers, or imported lists only. */
export type MessageAudienceType = 'ALL' | 'SELECTED' | 'NONE'

/** Campaign lifecycle as the backend reports it; never derived in the UI. */
export type MessageCampaignStatus = 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'COMPLETED' | 'CANCELLED'

/** Message log status codes: 1 Pending, 2 Processing, 3 Sent, 4 Failed. */
export type MessageLogStatus = 1 | 2 | 3 | 4

/** Summary window: `today` (since local midnight), `7d` (default), `30d` or `all`. */
export type MessageSummaryPeriod = 'today' | '7d' | '30d' | 'all'

/** Per-campaign send progress, summed from its recipient rows. */
export interface MessageCampaignProgress {
  pending: number
  in_progress: number
  sent: number
  failed: number
  skipped: number
  cancelled: number
}

export interface EmailTemplate {
  id: number
  name: string
  subject: string
  body: string
  created_by: number | null
  created_at: string
  updated_at: string
}

/** Create needs all three; the update is a partial of it. */
export interface EmailTemplateRequest {
  name: string
  subject: string
  body: string
}

export type EmailTemplateUpdateRequest = Partial<EmailTemplateRequest>

/** `POST /api/v1/email-templates/preview/`: render for a sample customer, send nothing. */
export interface EmailTemplatePreviewRequest {
  subject: string
  body: string
  first_name?: string
  full_name?: string
}

export interface EmailTemplatePreview {
  subject: string
  body: string
}

export interface EmailTemplateListParams {
  page?: number
  page_size?: number
  search?: string
}

/** Why an address was kept out of the audience. */
export type EmailSkipReason =
  | 'OPTED_OUT'
  | 'INACTIVE'
  | 'NO_EMAIL'
  | 'INVALID_EMAIL'
  | 'DUPLICATE'
  | 'DO_NOT_MESSAGE'

export interface EmailCampaign {
  id: number
  name: string
  /** Email template id; `null` when the subject/body were written by hand. */
  template: number | null
  subject: string
  body: string
  audience_type: MessageAudienceType
  /** Customer profile ids (`audience_type: 'SELECTED'`). */
  customers: number[]
  /** Imported contact-list ids. */
  contact_lists: number[]
  status: MessageCampaignStatus
  scheduled_at: string | null
  started_at: string | null
  finished_at: string | null
  total_recipients: number
  /** Customers left out of the audience, by reason. */
  skipped: Partial<Record<EmailSkipReason, number>>
  progress: MessageCampaignProgress
  /** The dispatcher is overdue (Beat or the worker is probably stopped). */
  stalled: boolean
  overdue_seconds: number | null
  created_by: number | null
  created_at: string
  updated_at: string
}

/** Only `name` is required: write a subject and body, or choose a template. */
export interface EmailCampaignRequest {
  name: string
  template?: number | null
  subject?: string
  body?: string
  audience_type?: MessageAudienceType
  customers?: number[]
  contact_lists?: number[]
}

export type EmailCampaignUpdateRequest = Partial<EmailCampaignRequest>

export interface EmailCampaignListParams {
  page?: number
  page_size?: number
  search?: string
  status?: MessageCampaignStatus
  audience_type?: MessageAudienceType
  ordering?: string
}

/** A rendered sample of the campaign text, as the preview shows it. */
export interface EmailCampaignSample {
  email: string
  subject: string
  body: string
}

/** `GET /api/v1/email-campaigns/{id}/preview/`: who would get it now; sends nothing. */
export interface EmailCampaignPreview {
  recipients: number
  from_customers: number
  from_lists: number
  skipped: Partial<Record<EmailSkipReason, number>>
  skipped_total: number
  samples: EmailCampaignSample[]
  warnings: string[]
}

/** Omit `scheduled_at` to send now; a naive time is read in the campaign timezone. */
export interface EmailCampaignSendRequest {
  scheduled_at?: string | null
}

/** The campaign after `send/`; the action adds `warnings`. */
export type EmailCampaignSendResult = EmailCampaign & { warnings?: string[] }

export interface EmailCampaignTestSendRequest {
  email: string
}

export interface EmailCampaignMessages {
  total: number
  in_progress: number
  sent: number
  failed: number
  failure_rate: number | null
}

/** `GET /api/v1/email-campaigns/summary/` for the summary cards. */
export interface EmailCampaignSummary {
  period: string
  total: number
  by_status: Partial<Record<MessageCampaignStatus, number>>
  next_scheduled_at: string | null
  /** Campaigns whose dispatcher is overdue. */
  stalled: number
  messages: EmailCampaignMessages
}
// ── End email marketing admin (issue#109) ───────────────────────

// ── SMS marketing admin (issue#111) ─────────────────────────────
// Typed up front with the shared marketing components (issue#109), which
// render both channels; the SMS API/store/page surface lands with issue#111.

/** Masked (sender ID) or non-masked (the gateway's own number). */
export type SmsSenderType = 'MASKED' | 'NON_MASKED'

/** How the gateway counts a message: characters, encoding and linked parts. */
export interface SmsSize {
  characters: number
  /** `GSM-7` or `Unicode`. */
  encoding: string
  parts: number
}

/** Why a number was kept out of the audience. */
export type SmsSkipReason =
  | 'OPTED_OUT'
  | 'INACTIVE'
  | 'NO_PHONE'
  | 'INVALID_PHONE'
  | 'DUPLICATE'
  | 'DO_NOT_MESSAGE'

export interface SmsTemplate {
  id: number
  name: string
  body: string
  /** SMS size of the body rendered for a customer without a name. */
  size: SmsSize
  created_by: number | null
  created_at: string
  updated_at: string
}

export interface SmsTemplateRequest {
  name: string
  body: string
}

export type SmsTemplateUpdateRequest = Partial<SmsTemplateRequest>

/** `POST /api/v1/sms-templates/preview/`: render for a sample customer, send nothing. */
export interface SmsTemplatePreviewRequest {
  body: string
  first_name?: string
  full_name?: string
}

/** The rendered message plus its size. */
export interface SmsTemplatePreview extends SmsSize {
  message: string
}

export interface SmsTemplateListParams {
  page?: number
  page_size?: number
  search?: string
}

export interface SmsCampaign {
  id: number
  name: string
  /** SMS template id; `null` when the message was written by hand. */
  template: number | null
  message: string
  sender_type: SmsSenderType
  audience_type: MessageAudienceType
  /** Customer profile ids (`audience_type: 'SELECTED'`). */
  customers: number[]
  /** Imported contact-list ids. */
  contact_lists: number[]
  status: MessageCampaignStatus
  scheduled_at: string | null
  started_at: string | null
  finished_at: string | null
  total_recipients: number
  /** Customers left out of the audience, by reason. */
  skipped: Partial<Record<SmsSkipReason, number>>
  progress: MessageCampaignProgress
  /** SMS size of the message for a customer without a name. */
  size: SmsSize
  /** The dispatcher is overdue (Beat or the worker is probably stopped). */
  stalled: boolean
  overdue_seconds: number | null
  created_by: number | null
  created_at: string
  updated_at: string
}

/** Only `name` is required: write a message, or choose a template. */
export interface SmsCampaignRequest {
  name: string
  template?: number | null
  message?: string
  sender_type?: SmsSenderType
  audience_type?: MessageAudienceType
  customers?: number[]
  contact_lists?: number[]
}

export type SmsCampaignUpdateRequest = Partial<SmsCampaignRequest>

export interface SmsCampaignListParams {
  page?: number
  page_size?: number
  search?: string
  status?: MessageCampaignStatus
  audience_type?: MessageAudienceType
  ordering?: string
}

/** A rendered sample of the message, with its size, as the preview shows it. */
export interface SmsCampaignSample extends SmsSize {
  phone: string
  message: string
}

/** `GET /api/v1/sms-campaigns/{id}/preview/`: who would get it now; sends nothing. */
export interface SmsCampaignPreview {
  recipients: number
  from_customers: number
  from_lists: number
  skipped: Partial<Record<SmsSkipReason, number>>
  skipped_total: number
  /** Total SMS parts the send would take. */
  total_parts: number
  samples: SmsCampaignSample[]
  warnings: string[]
}

/** Omit `scheduled_at` to send now; a naive time is read in the campaign timezone. */
export interface SmsCampaignSendRequest {
  scheduled_at?: string | null
}

/** The campaign after `send/`; the action adds `warnings`. */
export type SmsCampaignSendResult = SmsCampaign & { warnings?: string[] }

export interface SmsCampaignTestSendRequest {
  phone: string
}

export interface SmsCampaignMessages {
  total: number
  in_progress: number
  sent: number
  failed: number
  failure_rate: number | null
}

/** `GET /api/v1/sms-campaigns/summary/` for the summary cards. */
export interface SmsCampaignSummary {
  period: string
  total: number
  by_status: Partial<Record<MessageCampaignStatus, number>>
  next_scheduled_at: string | null
  /** Campaigns whose dispatcher is overdue. */
  stalled: number
  messages: SmsCampaignMessages
}
// ── End SMS marketing admin (issue#111) ──────────────────────────

// ── Marketing data: contact lists, do-not-message, logs (issue#113) ─
// One delimited block for the shared marketing-data surface of both
// channels (imported contact lists, do-not-message entries, message logs
// and the storefront unsubscribe link).

export type EmailType =
  | 'WELCOME'
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGED'
  | 'ORDER_CONFIRMATION'
  | 'ORDER_CANCELLED'
  | 'ORDER_SHIPPED'
  | 'ORDER_PLACED_NOTIFICATION'
  | 'ORDER_CANCELLED_NOTIFICATION'
  | 'CAMPAIGN'
  | 'TEST'

export type SmsType = 'TEST' | 'PHONE_VERIFICATION' | 'WELCOME' | 'CAMPAIGN'

/** Imported contact list; the SMS list row is the same shape. */
export interface EmailContactList {
  id: number
  name: string
  /** Where the addresses came from, e.g. an event sign-up. */
  source: string
  consent_confirmed: boolean
  contact_count: number
  created_by: number | null
  created_at: string
  updated_at: string
}

export type SmsContactList = EmailContactList

/** A row of an imported email list. */
export interface EmailContact {
  id: number
  email: string
  name: string
}

/** A row of an imported SMS list, with its recorded consent. */
export interface SmsContact {
  id: number
  phone: string
  name: string
  consent_source: string
  consent_confirmed_by: number | null
  consent_confirmed_at: string | null
}

/** One bad line of an import, with its row number. */
export interface MessageImportInvalidRow {
  row: number
  value: string
  reason: string
}

export interface EmailContactImportReport {
  total_rows: number
  valid: number
  /** Rows that would be added. */
  to_add: number
  duplicates_in_file: number
  already_in_list: number
  do_not_message: number
  already_customers: number
  invalid: number
  invalid_rows: MessageImportInvalidRow[]
  /** The first few addresses that would be added. */
  samples: Array<{ email: string; name: string }>
}

/** Same report as email, plus how many numbers needed a leading 0 restored. */
export interface SmsContactImportReport {
  total_rows: number
  valid: number
  to_add: number
  duplicates_in_file: number
  leading_zero_added: number
  already_in_list: number
  do_not_message: number
  already_customers: number
  invalid: number
  invalid_rows: MessageImportInvalidRow[]
  samples: Array<{ phone: string; name: string }>
}

/** The addresses/numbers to import: an uploaded CSV/.xlsx `file` or pasted `text`. */
export interface EmailContactImportPreviewRequest {
  text?: string
  file?: File
}

export interface EmailContactImportRequest extends EmailContactImportPreviewRequest {
  /** Importing needs this confirmed. */
  consent_confirmed: boolean
}

/** Creating a list imports its first addresses in the same call. */
export interface EmailContactListCreateRequest extends EmailContactImportRequest {
  name: string
  source?: string
}

export interface SmsContactImportPreviewRequest {
  text?: string
  file?: File
  /** Retry a number that is invalid as written with the leading 0 a spreadsheet may have removed. */
  add_leading_zero?: boolean
}

export interface SmsContactImportRequest extends SmsContactImportPreviewRequest {
  /** Importing needs this confirmed. */
  consent_confirmed: boolean
}

export interface SmsContactListCreateRequest extends SmsContactImportRequest {
  name: string
  source?: string
}

/** Appending to an existing list; `source` becomes the consent source of the added contacts. */
export interface SmsContactAppendRequest extends SmsContactImportRequest {
  source?: string
}

/** Creating a list answers with its row plus the import report of its first batch. */
export type EmailContactListCreateResult = EmailContactList & { import: EmailContactImportReport }
export type SmsContactListCreateResult = SmsContactList & { import: SmsContactImportReport }

export interface EmailContactListSummary {
  lists: number
  contacts: number
}

export type SmsContactListSummary = EmailContactListSummary

/** An address that never gets promotional email (transactional email is unaffected). */
export interface EmailDoNotMessage {
  id: number
  email: string
  note: string
  created_by: number | null
  created_at: string
}

export interface EmailDoNotMessageRequest {
  email: string
  note?: string
}

/** A number that never gets promotional SMS. */
export interface SmsDoNotMessage {
  id: number
  phone: string
  note: string
  created_by: number | null
  created_at: string
}

export interface SmsDoNotMessageRequest {
  phone: string
  note?: string
}

export interface MessageDoNotMessageSummary {
  /** Addresses/numbers on the do-not-message list. */
  blocked: number
  /** Active customers who opted out of promotional messages. */
  customers_opted_out: number
}

/** One row of the email message log (read-only). */
export interface EmailLog {
  id: number
  email_type: EmailType
  email_type_label: string
  status: MessageLogStatus
  status_label: string
  recipient: string
  sender: string
  subject: string
  provider: string
  provider_message_id: string
  error_message: string
  sent_at: string | null
  related_user: number | null
  /** Email campaign id when the message belongs to one. */
  campaign: number | null
  created_at: string
  updated_at: string
}

/** One row of the SMS message log (read-only). */
export interface SmsLog {
  id: number
  sms_type: SmsType
  status: MessageLogStatus
  status_label: string
  /** Normalised phone. */
  recipient: string
  message: string
  sender_type: SmsSenderType
  provider: string
  provider_message_id: string
  /** Status code the gateway returned for the send. */
  provider_status: string
  provider_response: unknown
  /** Raw answer of the last delivery-status check. */
  delivery_report: unknown
  delivery_checked_at: string | null
  error_message: string
  sent_at: string | null
  related_user: number | null
  /** SMS campaign id when the message belongs to one. */
  campaign: number | null
  created_by: number | null
  created_by_name: string
  created_at: string
  updated_at: string
}

export interface EmailLogListParams {
  page?: number
  page_size?: number
  search?: string
  /** Filter to one campaign's messages. */
  campaign?: number
  email_type?: EmailType
  provider?: string
  /** One or several statuses (1 Pending, 2 Processing, 3 Sent, 4 Failed). */
  status?: MessageLogStatus[]
}

export interface SmsLogListParams {
  page?: number
  page_size?: number
  search?: string
  campaign?: number
  sms_type?: SmsType
  provider?: string
  status?: MessageLogStatus[]
}

/** Counts by status for the summary cards (`{sms,email}-logs/summary/`). */
export interface MessageLogSummary {
  period: string
  total: number
  pending: number
  processing: number
  /** Pending plus processing. */
  in_progress: number
  sent: number
  failed: number
  /** Failed / (sent + failed) in percent; null when none has finished. */
  failure_rate: number | null
}

/** `POST /api/v1/email-logs/send-test/`: one test email, queued to the log. */
export interface SendTestEmailRequest {
  recipient: string
  subject?: string
  body?: string
}

/** `POST /api/v1/sms-logs/send-test/`: one test SMS, queued to the log. */
export interface SendTestSmsRequest {
  phone: string
  message?: string
  sender_type?: SmsSenderType
}

/**
 * The storefront unsubscribe link (`GET/POST /api/v1/email/unsubscribe/`).
 * `unsubscribed` only comes back from the POST.
 */
export interface EmailUnsubscribeResponse {
  email: string
  unsubscribed?: boolean
}
// ── End marketing data (issue#113) ───────────────────────────────

// ── Company settings & order notifications (issue#114) ───────────

/** Stored company values (what the admin form edits) plus the resolved `effective` values. */
export interface CompanySettings {
  name: string
  address: string
  phone: string
  email: string
  website: string
  tax_id_label: string
  tax_id: string
  invoice_footer_note: string
  /** Absolute URL of the uploaded logo, or `null`. */
  logo_url: string | null
  /** What documents actually print: the stored values with env fallbacks applied. */
  effective: CompanyEffectiveSettings
  updated_at: string
}

export interface CompanyEffectiveSettings {
  name: string
  address: string
  phone: string
  email: string
  website: string
  tax_id_label: string
  tax_id: string
  invoice_footer_note: string
  has_logo: boolean
}

/** `PATCH /api/v1/company-settings/`; every field is optional. */
export type CompanySettingsRequest = Partial<Pick<CompanySettings,
  | 'name'
  | 'address'
  | 'phone'
  | 'email'
  | 'website'
  | 'tax_id_label'
  | 'tax_id'
  | 'invoice_footer_note'
>>

/** An internal address notified when an order is placed or cancelled. */
export interface OrderNotificationRecipient {
  id: number
  email: string
  /** Optional label, e.g. "Warehouse" or a person. */
  name: string
  /** Pauses a recipient without removing it. */
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface OrderNotificationRecipientDetail extends OrderNotificationRecipient {
  created_by: string
  updated_by: string
}

export interface OrderNotificationRecipientRequest {
  email: string
  name?: string
  is_active?: boolean
}

export interface OrderNotificationRecipientParams {
  page?: number
  page_size?: number
  search?: string
  is_active?: boolean
  ordering?: string
}
// ── End company settings & order notifications (issue#114) ───────

// ── Attributes admin (issue #116) ────────────────────────────────
// BEGIN issue#116 block
// (one delimited block for the admin attribute surface —
// src/api/attributes.ts. Attributes and their values are what the
// public `GET /api/v1/products/attribute-facets/` (issue #94 block,
// `AttributeFacet`) exposes as storefront catalog facets: this admin
// surface is what manages those facets.)

/** A product attribute, e.g. "RAM Type"; rows carry the live value count. */
export interface Attribute {
  id: number
  name: string
  /** Generated from the name on create and never changed. */
  slug: string
  /** Specification section, e.g. "Memory"; free text, `''` when unset. */
  group: string
  unit: string
  /** Offer this attribute as a storefront filter (`attribute-facets`). */
  is_filterable: boolean
  display_order: number
  /** Count of the attribute's active values. */
  values_count: number
  created_at?: string
  updated_at?: string
}

export interface AttributeListParams {
  page?: number
  page_size?: number
  /** Matches `name` and `group`. */
  search?: string
  is_filterable?: boolean
  group?: string
  /** `display_order`, `name`, `created_at` or `id` (prefix for descending). */
  ordering?: string
}

/** Input for `POST /api/v1/attributes/`; the slug is server-generated. */
export interface AttributeCreateRequest {
  name: string
  group?: string
  unit?: string
  is_filterable?: boolean
  display_order?: number
}

export type AttributeUpdateRequest = Partial<AttributeCreateRequest>

/** One value of an attribute, e.g. "DDR5"; rows carry the live product count. */
export interface AttributeValue {
  id: number
  /** The owning attribute's id. */
  attribute: number
  value: string
  /** Generated from the value on create and never changed. */
  slug: string
  /** Leading number of the value ("3200MHz" → 3200); `null` when none. */
  numeric_value: number | string | null
  display_order: number
  /** Count of active products using this value. */
  product_count: number
  created_at?: string
  updated_at?: string
}

export interface AttributeValueListParams {
  page?: number
  page_size?: number
  /** Matches `value`. */
  search?: string
  attribute?: number
  /** `display_order`, `numeric_value`, `value` or `id`. */
  ordering?: string
}

/**
 * Input for `POST /api/v1/attribute-values/`. The endpoint is
 * get-or-create: a value matching an existing one (ignoring case,
 * spaces, hyphens and underscores) answers 200 with that value
 * instead of creating a duplicate (201 when created).
 */
export interface AttributeValueCreateRequest {
  attribute: number
  value: string
}

export interface AttributeValueUpdateRequest {
  value?: string
  display_order?: number
}
// END issue#116 block

// ── Analytics (issue #118) ─────────────────────────────────────
// BEGIN issue#118 block
// (one delimited block for the analytics surface — src/api/analytics.ts)

/** `POST /api/v1/analytics/heartbeat/` body. */
export interface VisitorHeartbeatRequest {
  /** Client-generated, non-persistent id (sessionStorage); 1–64 chars. */
  session_id: string
}

/** `GET /api/v1/analytics/live-visitors/` payload (`{ success, data }`). */
export interface LiveVisitorsReport {
  /** Distinct visitor sessions with a heartbeat in the last 90 seconds. */
  count: number
  as_of: string
}

export interface TrafficPeriod {
  days: number
  start_date: string
  end_date: string
}

export interface TrafficChannel {
  channel: string
  sessions: number
}

export interface TrafficCountry {
  country: string
  sessions: number
}

/**
 * `GET /api/v1/analytics/traffic/?days=` payload (GA4). `configured:
 * false` — answered with HTTP 503 — is real data ("not connected"),
 * not an error state; `error` then carries the reason.
 */
export interface TrafficReport {
  configured: boolean
  error?: string | null
  period: TrafficPeriod
  total_sessions: number
  /** Percentage (0–100, two decimals). */
  conversion_rate: number
  channels: TrafficChannel[]
  countries: TrafficCountry[]
}

/** Both analytics reports answer wrapped in `{ success, data }`. */
export interface AnalyticsEnvelope<T> {
  success: boolean
  data: T
}
// END issue#118 block

// ── System tools (issue #120) ───────────────────────────────────
// BEGIN issue#120 block
// (one delimited block for the system-tools surface: request logs —
// src/api/requestLogs.ts — and inventory movements — src/api/inventory.ts)

/** Slim identity summary embedded in a request log row. */
export interface RequestLogUserSummary {
  id: number
  full_name: string
  email: string | null
  username: string
}

/** One lean `GET /api/v1/request-logs/` row (no payload fields). */
export interface RequestLog {
  id: number
  request_id: string
  user: RequestLogUserSummary | null
  is_authenticated: boolean
  anonymous_id: string
  ip_address: string | null
  client_type: string
  request_method: string
  request_path: string
  route_pattern: string
  status_code: number
  is_success: boolean
  outcome: string
  duration_ms: number
  request_size_bytes: number
  response_size_bytes: number
  exception_type: string
  created_at: string
}

/**
 * `GET /api/v1/request-logs/{id}/`. The payload fields (`request_body`,
 * `form_fields`, `response_body`, `error_details`, `traceback`) are
 * permission-gated server-side and are *omitted* without their
 * permission — callers must render them only when present.
 */
export interface RequestLogDetail extends RequestLog {
  forwarded_for: string
  user_agent: string
  browser: string
  browser_version: string
  operating_system: string
  operating_system_version: string
  device_type: string
  is_mobile: boolean
  is_bot: boolean
  bot_name: string
  origin: string
  referer: string
  frontend_route: string
  query_parameters: Record<string, unknown>
  query_string: string
  headers: Record<string, unknown>
  is_multipart: boolean
  files: unknown[]
  file_count: number
  total_file_size_bytes: number
  started_at: string
  completed_at: string | null
  error_message: string
  /** Permission-gated; omitted without `view_request_log_request_payload`. */
  request_body?: unknown
  /** Permission-gated; omitted without `view_request_log_request_payload`. */
  form_fields?: Record<string, unknown>
  /** Permission-gated; omitted without `view_request_log_response_payload`. */
  response_body?: unknown
  /** Permission-gated; omitted without `view_request_log_error_details`. */
  error_details?: unknown
  /** Permission-gated; omitted without `view_request_log_traceback`. */
  traceback?: string
}

export interface RequestLogListParams {
  page?: number
  page_size?: number
  /** Matches `request_id`, `request_path`, `route_pattern`, `error_message`, `exception_type`. */
  search?: string
  ordering?: string
  user?: number
  is_authenticated?: boolean
  ip_address?: string
  client_type?: string
  request_method?: string
  status_code?: number
  /** Lower/upper bound of the status code range. */
  status_code_min?: number
  status_code_max?: number
  /** Slow requests: at least / at most this many ms. */
  min_duration_ms?: number
  max_duration_ms?: number
  /** Whether any error or exception was recorded. */
  has_error?: boolean
  error_message?: string
  created_after?: string
  created_before?: string
  created_date?: string
  created_hour?: number
  request_path?: string
  route_pattern?: string
  outcome?: string
  exception_type?: string
}

export type InventoryMovementType = 'PURCHASE' | 'SALE' | 'REFUND' | 'ADJUSTMENT' | 'OPENING'
export type InventoryMovementReferenceType = 'PURCHASE' | 'ORDER' | 'RETURN' | 'MANUAL'

/** One `GET /api/v1/inventory-movements/` row (read-only in the admin). */
export interface InventoryMovement {
  id: number
  /** `ProductVariant.__str__` (StringRelatedField), not an object. */
  product_variant: string | null
  /** Positive for stock in, negative for stock out. */
  quantity: number
  movement_type: InventoryMovementType
  reference_type: InventoryMovementReferenceType | null
  reference_id: number | null
  created_at: string
  created_by: string | null
}

export interface InventoryMovementListParams {
  page?: number
  page_size?: number
  ordering?: string
  movement_type?: InventoryMovementType
  /** Product id (`product_variant__product__id`). */
  product?: number
  /** Variant id (`product_variant__id`). */
  variant?: number
}
// END issue#120 block

// ── Admin permissions (issue #123) ──────────────────────────────
// BEGIN issue#123 block
// (one delimited block for the admin permission seam —
// src/composables/useAdminPermissions.ts)

/**
 * The `GET /api/v1/users/me/` profile as the backend's
 * `UserProfileSerializer` actually renders it (verified read-only
 * against `user_api/serializers/user.py`): in addition to the
 * `UserProfile` fields it carries a `permissions` list, a `role` and
 * the superuser flag. `to_representation` renames `is_superuser` to
 * `is_superadmin` and drops the separate name fields.
 */
export interface AdminUserProfile extends UserProfile {
  /** `sorted(user.get_all_permissions())` — `app_label.codename` strings. */
  permissions?: string[]
  role?: string | null
  /** Superuser flag, renamed from `is_superuser` by the serializer. */
  is_superadmin?: boolean
}
// END issue#123 block

// ── Reporting surface (issue #129) ─────────────────────────────
// BEGIN issue#129 block
// (one delimited block for the admin reporting endpoints behind the
// dashboard — src/api/sales.ts, src/api/products.ts, src/api/customers.ts.
// Shapes verified read-only against the shared backend's report
// serializers; money fields are DRF DecimalFields, rendered as strings.)

/** `{ success, data }` envelope most reporting endpoints answer with. */
export interface ReportEnvelope<T> {
  success: boolean
  data: T
}

/** Every period-scoped report echoes the window it covers. */
export interface ReportPeriod {
  days: number
  start_date: string
  end_date: string
}

/** `GET /api/v1/sales/summary/` — active sales counted per status. */
export type SaleCountSummary = Record<string, number>

/** `GET /api/v1/sales/pending-count/` data. */
export interface SalePendingCount {
  pending_orders: number
}

/** One point of `GET /api/v1/sales/reports/performance/` `daily_trend`. */
export interface SalesPerformanceTrendPoint {
  date: string
  order_count: number
  revenue: string | number
}

export interface SalesPerformanceOverview {
  total_orders: number
  total_revenue: string | number
  average_order_value: string | number
  delivered_order_amount: string | number
}

export interface SalesPerformanceComparison {
  previous_period_orders: number
  /** Percentage; null when the previous period had no orders/revenue. */
  order_growth_percentage: number | null
  previous_period_revenue: string | number
  revenue_growth_percentage: number | null
}

export interface SalesPerformanceLastOrder {
  id: number
  customer_name: string
  customer_email: string | null
  sale_date: string
  created_at: string
  total_amount: string | number
}

/** `GET /api/v1/sales/reports/performance/?days=` data. */
export interface SalesPerformanceReport {
  period: ReportPeriod
  overview: SalesPerformanceOverview
  comparison: SalesPerformanceComparison
  daily_trend: SalesPerformanceTrendPoint[]
  today_orders: number
  last_order: SalesPerformanceLastOrder | null
}

/** One row of `GET /api/v1/sales/reports/{by-category,by-brand}/`. */
export interface SalesReportGroupRow {
  id: number | null
  name: string
  slug: string | null
  sales_amount: string | number
  units_sold: number
}

/** `GET /api/v1/sales/reports/by-category/?days=` data. */
export interface SalesByCategoryReport {
  period: ReportPeriod
  total_sales: string | number
  categories: SalesReportGroupRow[]
}

/** `GET /api/v1/sales/reports/by-brand/?days=` data. */
export interface SalesByBrandReport {
  period: ReportPeriod
  total_sales: string | number
  brands: SalesReportGroupRow[]
}

/** One entry of `GET /api/v1/sales/recent/` data (the 5 latest orders). */
export interface RecentOrderSummary {
  invoice_number: string | null
  customer_name: string
  items: Array<{ id: number; slug: string; name: string }>
  status: string
  total: string | number
}

/** One entry of `GET /api/v1/products/top-selling/` `products`. */
export interface TopSellingProduct {
  product_name: string
  slug: string
  default_image: string | null
  sold_units: number
  order_count: number
}

/** `GET /api/v1/products/top-selling/?days=` data. */
export interface TopSellingProductsReport {
  period: ReportPeriod
  products: TopSellingProduct[]
}

/** One entry of `GET /api/v1/products/reports/restock-insight/` `products`. */
export interface RestockInsightProduct {
  product_name: string
  slug: string
  sold_units: number
  current_stock: number
  days_of_cover: number
}

/** `GET /api/v1/products/reports/restock-insight/?days=&cover_days=` data. */
export interface RestockInsightReport {
  period: ReportPeriod
  cover_days: number
  products: RestockInsightProduct[]
}

/**
 * `GET /api/v1/products/reports/overview/` — answered bare (no envelope).
 * `pending_reviews`, `unanswered_questions` and `best_seller_30d` are
 * `null` unless the caller holds the matching extra permission.
 */
export interface ProductOverviewReport {
  total: number
  new_last_30_days: number
  available: number
  out_of_stock: number
  upcoming: number
  zero_price: number
  needs_attention: number
  no_image: number
  no_category: number
  no_brand: number
  no_warranty: number
  pending_reviews: number | null
  unanswered_questions: number | null
  best_seller_30d: { product_name: string; slug: string; sold_units: number } | null
}

/**
 * `GET /api/v1/customers/reports/overview/` — answered bare (no envelope).
 * Rates are percentages; null when their denominator is zero.
 */
export interface CustomerOverviewReport {
  total_customers: number
  new_last_7_days: number
  new_last_30_days: number
  total_orders: number
  ordering_customers: number
  conversion_rate: string | number | null
  repeat_customers: number
  repeat_rate: string | number | null
  valid_phone_customers: number
  valid_phone_rate: string | number | null
  valid_email_customers: number
  valid_email_rate: string | number | null
  reachable_customers: number
  reachable_rate: string | number | null
}

/** One point of `GET /api/v1/customers/reports/new-customers/` `daily_trend`. */
export interface CustomerSignupTrendPoint {
  date: string
  count: number
}

/** `GET /api/v1/customers/reports/new-customers/?days=` data. */
export interface CustomerSignupReport {
  period: ReportPeriod
  daily_trend: CustomerSignupTrendPoint[]
}
// END issue#129 block

// ── Price watch & stock adjustments (issues #131, #133) ─────────
// BEGIN issue#131/133 block
// (one delimited block for the competitor price-watch surface —
// src/api/priceWatch.ts — and the manual stock adjustment write —
// src/api/inventory.ts. Money values are DRF decimals: strings over
// the wire, `null` when unknown — a missing price stays missing and
// is rendered as `—`, never as 0.)

/** How a competitor's product pages are fetched. */
export type PriceWatchFetcherType = 'DIRECT_HTTP' | 'BROWSER'

/** Outcome of one fetch attempt; every attempt stores a snapshot. */
export type PriceFetchStatus =
  | 'OK'
  | 'NO_PRICE'
  | 'BLOCKED'
  | 'NOT_FOUND'
  | 'PARSE_ERROR'
  | 'NETWORK_ERROR'

/** A competitor shop whose prices are watched. */
export interface PriceWatchCompetitor {
  id: number
  name: string
  website: string
  fetcher_type: PriceWatchFetcherType
  /** Detail only: optional CSS selector used when generic extraction finds nothing. */
  price_selector?: string
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface PriceWatchCompetitorInput {
  name: string
  website: string
  fetcher_type: PriceWatchFetcherType
  price_selector?: string
  is_active: boolean
}

export interface PriceWatchCompetitorListParams {
  page?: number
  page_size?: number
  /** Matches `name` and `website`. */
  search?: string
  ordering?: string
  is_active?: boolean
  fetcher_type?: PriceWatchFetcherType
}

/** One immutable fetch attempt — failures are stored as snapshots too. */
export interface PriceWatchSnapshot {
  id: number
  link: number
  price: string | number | null
  regular_price: string | number | null
  currency: string
  status: PriceFetchStatus
  http_status: number | null
  error_message: string | null
  fetched_at: string
}

/** Minimal product summary embedded in a link row. */
export interface PriceWatchLinkProductRef {
  id: number
  name: string
  slug: string
}

/** One competitor product link (`GET .../product-links/` row). */
export interface PriceWatchProductLink {
  id: number
  product: PriceWatchLinkProductRef
  competitor: PriceWatchCompetitor
  url: string
  is_active: boolean
  /** Newest snapshot or `null` when the link was never fetched. */
  latest_snapshot: PriceWatchSnapshot | null
  created_at: string
  updated_at?: string
}

/**
 * Create/update body. Records the URL only — creating or editing a
 * link never fetches a price.
 */
export interface PriceWatchProductLinkInput {
  product: number
  competitor: number
  url: string
  is_active: boolean
}

export interface PriceWatchLinkListParams {
  page?: number
  page_size?: number
  /** Matches `url`, product name and competitor name. */
  search?: string
  ordering?: string
  product?: number
  competitor?: number
  is_active?: boolean
}

export interface PriceWatchSnapshotListParams {
  page?: number
  page_size?: number
}

/**
 * `POST .../product-links/{id}/refresh/` answers `202`: the re-fetch
 * is queued for a background task, never done inside the request.
 */
export interface PriceWatchRefreshResult {
  link: number
  status: string
}

/** One competitor row of the comparison payload (issue #808). */
export interface PriceComparisonRow {
  competitor_id: number
  competitor: string
  link_id: number
  url: string
  status: PriceFetchStatus | null
  price: string | number | null
  regular_price: string | number | null
  currency: string
  http_status: number | null
  fetched_at: string | null
  is_stale: boolean
  is_paused: boolean
  /** Backend-computed; clients display these as-is, never recalculate. */
  delta: string | number | null
  delta_percent: string | number | null
}

/**
 * `GET /api/v1/price-watch/products/{product_id}/prices/` — our price
 * next to every linked competitor's latest known price. Not paginated.
 */
export interface PriceComparison {
  product_id: number
  product_name: string
  product_slug: string
  our_price: string | number | null
  competitors: PriceComparisonRow[]
}

/**
 * `POST /api/v1/inventory-movements/` — the manual stock adjustment
 * write (verified read-only against `InventoryMovementViewSet`, which
 * routes `CreateModelMixin`). Stock is the sum of active movements,
 * so posting one changes stock at once; `created_by` is stamped
 * server-side.
 */
export interface InventoryMovementCreateRequest {
  product_variant_id: number
  /** Signed: positive stock in, negative stock out. */
  quantity: number
  movement_type: InventoryMovementType
  reference_type?: InventoryMovementReferenceType | null
  reference_id?: number | null
}
// END issue#131/133 block

// ── Content security admin (issue#135) ─────────────────────────
// BEGIN issue#135 block
// One delimited block for the content-security admin suite —
// src/api/contentSecurity.ts, src/stores/admin/contentSecurity*.ts and
// the admin page built on them. Every shape mirrors the backend's
// content_security_api serializers (which split list, detail and
// create/update representations per rule family).

/** Rule classification shared by all seven detection-rule families. */
export type ContentSecurityRuleCategory =
  | 'GAMBLING'
  | 'ADULT'
  | 'DRUG'
  | 'MALWARE'
  | 'SCAM'
  | 'SPAM'
  | 'PHISHING'
  | 'REDIRECT'
  | 'INJECTION'
  | 'OBFUSCATION'
  | 'HIDDEN_CONTENT'

export type ContentSecurityRuleSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

export type KeywordRuleMatchType = 'WORD' | 'SUBSTRING'
export type DomainRuleMatchType = 'EXACT' | 'SUBDOMAIN'
export type HtmlAttributePatternType = 'ATTRIBUTE' | 'SCHEME'
export type RedirectMechanismType = 'JAVASCRIPT' | 'META_REFRESH'
export type ObfuscationIndicator = 'HTML_ENTITY' | 'PERCENT_ENCODING' | 'JS_ESCAPE' | 'BASE64'

export type ContentScanContentType = 'PRODUCT' | 'CATEGORY'
export type ContentScanType = 'OBJECT' | 'CONTENT_TYPE' | 'ALL'
export type ContentScanStatus = 'CLEAN' | 'LOW_RISK' | 'REVIEW' | 'HIGH_RISK' | 'CRITICAL'
export type ContentScanDetector =
  | 'KEYWORD'
  | 'DOMAIN'
  | 'HTML_TAG'
  | 'HTML_ATTRIBUTE'
  | 'REDIRECT'
  | 'HIDDEN_CONTENT'
  | 'OBFUSCATION'

/**
 * Human review state of a finding:
 * PENDING -> FALSE_POSITIVE (terminal), PENDING -> CONFIRMED -> RESOLVED
 * (terminal). Every other transition is refused (400).
 */
export type ContentFindingReviewStatus = 'PENDING' | 'FALSE_POSITIVE' | 'CONFIRMED' | 'RESOLVED'

/** The seven detection-rule families, keyed to their API path segments. */
export type ContentSecurityRuleFamily =
  | 'keyword'
  | 'domain'
  | 'hidden-content'
  | 'obfuscation'
  | 'redirect'
  | 'html-tag'
  | 'html-attribute'

/** Fields every rule list row carries (`BaseRuleListSerializer`). */
export interface ContentSecurityRuleRowBase {
  id: number
  category: ContentSecurityRuleCategory
  severity: ContentSecurityRuleSeverity
  is_enabled: boolean
  is_active: boolean
  created_at: string
}

/** Fields every rule detail carries (`BaseRuleDetailSerializer`). */
export interface ContentSecurityRuleDetailBase extends ContentSecurityRuleRowBase {
  description: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

/** Fields every rule create/update payload carries. */
export interface ContentSecurityRuleWriteBase {
  category: ContentSecurityRuleCategory
  severity: ContentSecurityRuleSeverity
  is_enabled: boolean
  description: string
}

// ── Keyword rules ──────────────────────────────────────────────
export interface KeywordRuleRow extends ContentSecurityRuleRowBase {
  keyword: string
  match_type: KeywordRuleMatchType
}

export interface KeywordRuleDetail extends ContentSecurityRuleDetailBase {
  keyword: string
  match_type: KeywordRuleMatchType
}

export interface KeywordRuleWrite extends ContentSecurityRuleWriteBase {
  keyword: string
  match_type: KeywordRuleMatchType
}

export interface KeywordRuleListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  category?: ContentSecurityRuleCategory
  severity?: ContentSecurityRuleSeverity
  is_enabled?: boolean
  is_active?: boolean
  match_type?: KeywordRuleMatchType
}

// ── Domain rules ───────────────────────────────────────────────
export interface DomainRuleRow extends ContentSecurityRuleRowBase {
  domain: string
  match_type: DomainRuleMatchType
}

export interface DomainRuleDetail extends ContentSecurityRuleDetailBase {
  domain: string
  match_type: DomainRuleMatchType
}

export interface DomainRuleWrite extends ContentSecurityRuleWriteBase {
  domain: string
  match_type: DomainRuleMatchType
}

export interface DomainRuleListParams extends Omit<KeywordRuleListParams, 'match_type'> {
  match_type?: DomainRuleMatchType
}

// ── Hidden-content rules ───────────────────────────────────────
export interface HiddenContentRuleRow extends ContentSecurityRuleRowBase {
  pattern: string
}

export interface HiddenContentRuleDetail extends ContentSecurityRuleDetailBase {
  pattern: string
}

export interface HiddenContentRuleWrite extends ContentSecurityRuleWriteBase {
  pattern: string
}

export type HiddenContentRuleListParams = Omit<KeywordRuleListParams, 'match_type'>

// ── Obfuscation rules ──────────────────────────────────────────
export interface ObfuscationRuleRow extends ContentSecurityRuleRowBase {
  indicator: ObfuscationIndicator
}

export interface ObfuscationRuleDetail extends ContentSecurityRuleDetailBase {
  indicator: ObfuscationIndicator
  /** BASE64 rules only; other indicators ignore it. */
  min_length: number
}

export interface ObfuscationRuleWrite extends ContentSecurityRuleWriteBase {
  indicator: ObfuscationIndicator
  /** BASE64 rules only; omitted otherwise. */
  min_length?: number
}

export interface ObfuscationRuleListParams extends Omit<KeywordRuleListParams, 'match_type'> {
  indicator?: ObfuscationIndicator
}

// ── Redirect rules ─────────────────────────────────────────────
export interface RedirectRuleRow extends ContentSecurityRuleRowBase {
  mechanism: string
  mechanism_type: RedirectMechanismType
}

export interface RedirectRuleDetail extends ContentSecurityRuleDetailBase {
  mechanism: string
  mechanism_type: RedirectMechanismType
}

export interface RedirectRuleWrite extends ContentSecurityRuleWriteBase {
  mechanism: string
  mechanism_type: RedirectMechanismType
}

export interface RedirectRuleListParams extends Omit<KeywordRuleListParams, 'match_type'> {
  mechanism_type?: RedirectMechanismType
}

// ── HTML tag rules ─────────────────────────────────────────────
export interface HtmlTagRuleRow extends ContentSecurityRuleRowBase {
  tag: string
}

export interface HtmlTagRuleDetail extends ContentSecurityRuleDetailBase {
  tag: string
}

export interface HtmlTagRuleWrite extends ContentSecurityRuleWriteBase {
  tag: string
}

export type HtmlTagRuleListParams = Omit<KeywordRuleListParams, 'match_type'>

// ── HTML attribute rules ───────────────────────────────────────
export interface HtmlAttributeRuleRow extends ContentSecurityRuleRowBase {
  pattern: string
  pattern_type: HtmlAttributePatternType
}

export interface HtmlAttributeRuleDetail extends ContentSecurityRuleDetailBase {
  pattern: string
  pattern_type: HtmlAttributePatternType
}

export interface HtmlAttributeRuleWrite extends ContentSecurityRuleWriteBase {
  pattern: string
  pattern_type: HtmlAttributePatternType
}

export interface HtmlAttributeRuleListParams extends Omit<KeywordRuleListParams, 'match_type'> {
  pattern_type?: HtmlAttributePatternType
}

// ── Per-family lookup maps ─────────────────────────────────────
export interface ContentSecurityRuleRowMap {
  keyword: KeywordRuleRow
  domain: DomainRuleRow
  'hidden-content': HiddenContentRuleRow
  obfuscation: ObfuscationRuleRow
  redirect: RedirectRuleRow
  'html-tag': HtmlTagRuleRow
  'html-attribute': HtmlAttributeRuleRow
}

export interface ContentSecurityRuleDetailMap {
  keyword: KeywordRuleDetail
  domain: DomainRuleDetail
  'hidden-content': HiddenContentRuleDetail
  obfuscation: ObfuscationRuleDetail
  redirect: RedirectRuleDetail
  'html-tag': HtmlTagRuleDetail
  'html-attribute': HtmlAttributeRuleDetail
}

export interface ContentSecurityRuleWriteMap {
  keyword: KeywordRuleWrite
  domain: DomainRuleWrite
  'hidden-content': HiddenContentRuleWrite
  obfuscation: ObfuscationRuleWrite
  redirect: RedirectRuleWrite
  'html-tag': HtmlTagRuleWrite
  'html-attribute': HtmlAttributeRuleWrite
}

export interface ContentSecurityRuleParamsMap {
  keyword: KeywordRuleListParams
  domain: DomainRuleListParams
  'hidden-content': HiddenContentRuleListParams
  obfuscation: ObfuscationRuleListParams
  redirect: RedirectRuleListParams
  'html-tag': HtmlTagRuleListParams
  'html-attribute': HtmlAttributeRuleListParams
}

/** Any rule list row, for union-typed renderers. */
export type ContentSecurityRuleRow = ContentSecurityRuleRowMap[ContentSecurityRuleFamily]
/** Any rule detail, for union-typed renderers. */
export type ContentSecurityRuleDetail = ContentSecurityRuleDetailMap[ContentSecurityRuleFamily]
/** Any rule create/update payload. */
export type ContentSecurityRuleWrite = ContentSecurityRuleWriteMap[ContentSecurityRuleFamily]

/** `GET /api/v1/content-security/detection-rules/summary/` — tab badges. */
export interface DetectionRuleSummary {
  keyword_rules: number
  domain_rules: number
  hidden_content_rules: number
  obfuscation_rules: number
  redirect_rules: number
  html_attribute_rules: number
  html_tag_rules: number
  total: number
}

// ── Scans ──────────────────────────────────────────────────────
/** Row of `GET /api/v1/content-security/scans/` (`ContentScanListSerializer`). */
export interface ContentScanListRow {
  id: number
  content_type: ContentScanContentType
  object_id: number
  field_name: string
  status: ContentScanStatus
  risk_score: number
  finding_count: number
  scanner_version: string
  scanned_at: string
}

/** `GET /api/v1/content-security/scans/{id}/` — adds the label and findings. */
export interface ContentScanDetail {
  id: number
  content_type: ContentScanContentType
  object_id: number
  /** Name of the scanned object; empty once the object is gone. */
  object_label: string
  field_name: string
  status: ContentScanStatus
  risk_score: number
  scanner_version: string
  content_hash: string
  scanned_at: string
  created_at: string
  updated_at: string
  findings: ContentScanFindingDetail[]
}

/** Body of `POST /api/v1/content-security/scans/`; `scan_type` defaults to OBJECT. */
export interface ContentScanRunRequest {
  scan_type: ContentScanType
  content_type?: ContentScanContentType
  object_id?: number
  field_names?: string[]
}

/**
 * `201` body of `POST /api/v1/content-security/scans/`. A CONTENT_TYPE or
 * ALL run reports counters only (`scans` stays empty).
 */
export interface ContentScanRunResult {
  scanned_objects: number
  scanned_fields: number
  flagged_fields: number
  total_findings: number
  status_counts: Partial<Record<ContentScanStatus, number>>
  scans: ContentScanListRow[]
}

export interface ContentScanListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  content_type?: ContentScanContentType
  object_id?: number
  field_name?: string
  status?: ContentScanStatus
  scanner_version?: string
  risk_score_min?: number
  risk_score_max?: number
  scanned_after?: string
  scanned_before?: string
}

// ── Findings ───────────────────────────────────────────────────
/** Row of `GET /api/v1/content-security/findings/` (list serializer). */
export interface ContentScanFindingListRow {
  id: number
  scan: number
  content_type: ContentScanContentType
  object_id: number
  field_name: string
  detector: ContentScanDetector
  category: ContentSecurityRuleCategory
  severity: ContentSecurityRuleSeverity
  rule_value: string
  matched_value: string
  message: string
  review_status: ContentFindingReviewStatus
  created_at: string
}

/** Finding detail — adds rule id, metadata and the review record. */
export interface ContentScanFindingDetail {
  id: number
  scan: number
  content_type: ContentScanContentType
  object_id: number
  field_name: string
  detector: ContentScanDetector
  rule_id_value: number | null
  rule_value: string
  category: ContentSecurityRuleCategory
  severity: ContentSecurityRuleSeverity
  matched_value: string
  message: string
  metadata: Record<string, unknown>
  review_status: ContentFindingReviewStatus
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string
  created_at: string
  updated_at: string
}

/** Body of `POST /findings/{id}/review/` — only FALSE_POSITIVE or CONFIRMED. */
export interface ContentScanFindingReviewRequest {
  review_status: 'FALSE_POSITIVE' | 'CONFIRMED'
  review_note?: string
}

/** Body of `POST /findings/{id}/resolve/` — CONFIRMED findings only. */
export interface ContentScanFindingResolveRequest {
  review_note?: string
}

export interface ContentScanFindingListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  scan?: number
  detector?: ContentScanDetector
  category?: ContentSecurityRuleCategory
  severity?: ContentSecurityRuleSeverity
  review_status?: ContentFindingReviewStatus
  content_type?: ContentScanContentType
  object_id?: number
  field_name?: string
  /** Parent scan status. */
  status?: ContentScanStatus
  rule_id?: number
}
// END issue#135 block
// ── Customer 360 detail tabs (issue #147) — ONE block ──────────
// (one delimited block for the staff customer-360 surface in
// src/api/customers.ts — summary / cart / wishlist / addresses /
// verification / phone history / staff actions. Shapes pinned against
// the deployed OpenAPI schema at /schema/.)

/** Latest order slice of {@link CustomerSummary}. */
export interface CustomerSummaryLastOrder {
  id: number
  invoice_number: string | null
  sale_date: string
  status: string
}

/** Response of `GET /api/v1/customers/{id}/summary/` (read-only). */
export interface CustomerSummary {
  customer_id: number
  /** Money kept after returns/reversals, decimal string. */
  net_ltv: string
  /** Decimal string; `null` when the customer has no completed order. */
  average_order_value: string | null
  total_orders: number
  cancelled_orders: number
  delivered_orders: number
  returned_orders: number
  /** Returned out of delivered + returned orders, in %; `null` when n/a. */
  return_rate: string | null
  last_order: CustomerSummaryLastOrder | null
}

/** Slim product for the staff cart and wishlist views. */
export interface CustomerActivityProduct {
  id: number
  name: string
  slug: string
  current_selling_price: string
  default_image: ProductImageRef | null
}

/** One line of the customer's live cart (`GET /api/v1/customers/{id}/cart/`). */
export interface CustomerCartItem {
  id: number
  product: CustomerActivityProduct
  quantity: number
  unit_price: string
  line_total: string
  added_at: string
}

/** Response of `GET /api/v1/customers/{id}/cart/` (read-only). */
export interface CustomerCart {
  id: number | null
  updated_at: string | null
  items: CustomerCartItem[]
  total_quantity: number
  subtotal: string
}

/** One row of `GET /api/v1/customers/{id}/wishlist/` (paginated). */
export interface CustomerWishlistItem {
  id: number
  product: CustomerActivityProduct
  added_at: string
}

/** Response of `GET /api/v1/customers/{id}/verification/`. */
export interface CustomerVerificationFlags {
  customer_id: number
  email_verified: boolean
  phone_verified: boolean
}

/** One row of `GET /api/v1/phone-verifications/?user=` — never the code. */
export interface PhoneVerificationRecord {
  id: number
  user: number
  phone: string
  attempts: number
  expires_at: string
  verified_at: string | null
  created_at: string
  /** VERIFIED, LOCKED (too many wrong attempts), EXPIRED or PENDING. */
  status: string
}

/** Body of `PATCH /api/v1/customers/{id}/phone/` (staff-only). */
export interface CustomerPhoneChangeRequest {
  /** The new phone in the stored form, e.g. +8801712345678. */
  phone: string
}
// ── End customer 360 detail tabs (issue #147) ──────────────────
// ── Users & roles admin (issue #150) — ONE block ──────────────
// (one delimited block for the admin users/roles surface in
// src/api/users.ts + src/api/roles.ts. Shapes pinned against the
// deployed OpenAPI schema at /schema/ — the `/api/v1/users/`,
// `/api/v1/roles/` and `/api/v1/permissions/` families.)

/** Group id + name (users list / assignment payloads). */
export interface RoleSummary {
  id: number
  name: string
}

/** One row of `GET /api/v1/permissions/` (read-only reference). */
export interface PermissionEntry {
  id: number
  codename: string
  name: string
}

/** One row of `GET /api/v1/roles/` — a Django group with its permissions. */
export interface RoleRecord {
  id: number
  name: string
  permissions: PermissionEntry[]
}

/** Body of the role create/update calls. */
export interface RoleCreateUpdateRequest {
  name: string
  /** Full permission set; omitted keeps the current one. */
  permission_ids?: number[]
}

/** One row of `GET /api/v1/users/`. */
export interface AdminUserListRow {
  id: number
  full_name: string
  email: string | null
  phone: string | null
  phone_verified: boolean
  username: string
  groups: RoleSummary[]
}

/** `GET /api/v1/users/{id}/` — the list row plus name parts. */
export interface AdminUserDetail extends AdminUserListRow {
  first_name: string | null
  middle_name: string | null
  last_name: string | null
  is_superuser: boolean
}

/** Body of `POST /api/v1/users/`; the password must be confirmed. */
export interface AdminUserCreateRequest {
  username: string
  password: string
  confirm_password: string
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
}

/** Body of `PUT`/`PATCH /api/v1/users/{id}/`; `username` is always sent. */
export interface AdminUserUpdateRequest {
  username: string
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
}

/** The minimal user shape the create/update actions answer. */
export interface AdminUserWriteResponse {
  id: number
  full_name: string
  username: string
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
}

export interface AdminUserListParams {
  page?: number
  page_size?: number
  search?: string
  /** Group (role) id. */
  role?: number
  /** Only rows whose e-mail is shared with another user. */
  duplicate_email?: boolean
  /** Only rows whose phone is shared with another user. */
  duplicate_phone?: boolean
}

/** Body of `POST /api/v1/users/{id}/assign-role/` and `remove-role/`. */
export interface AssignRoleRequest {
  role_id: number
}

export type RemoveRoleRequest = AssignRoleRequest

/** Body of `POST /api/v1/users/{id}/change-password/` (staff action). */
export interface AdminChangeUserPasswordRequest {
  password: string
  confirm_password: string
}

/** Body of `POST /api/v1/users/{id}/change-username/` (staff action). */
export interface AdminChangeUserUsernameRequest {
  username: string
}

/** Body of `POST /api/v1/users/{id}/change-email/` (staff action). */
export interface AdminChangeUserEmailRequest {
  email: string | null
}
// ── End users & roles admin (issue #150) ───────────────────────

// ── Shipping admin (issue #153) ─────────────────────────────────
// BEGIN issue#153 block
// (one delimited block for the admin shipping surface —
// src/api/shipping.ts. Zones, methods and the per-zone/method rates
// behind the storefront's /api/v1/shipping/options/.)

/** One delivery area (`/api/v1/shipping/zones/{id}/`). */
export interface ShippingZone {
  id: number
  name: string
  code: string
  /** Detail payload only; list rows omit it. */
  description?: string | null
  is_default: boolean
  is_active: boolean
  display_order: number
  created_at: string
  /** Detail payload only. */
  updated_at?: string
}

/** Body of `POST`/`PATCH` on `/api/v1/shipping/zones/`. */
export interface ShippingZoneRequest {
  name: string
  code: string
  description?: string
  is_default: boolean
  is_active: boolean
  display_order: number
}

/** One delivery method (`/api/v1/shipping/methods/{id}/`). */
export interface ShippingMethod {
  id: number
  name: string
  code: string
  /** Detail payload only; list rows omit it. */
  description?: string | null
  is_active: boolean
  display_order: number
  created_at: string
  /** Detail payload only. */
  updated_at?: string
}

/** Body of `POST`/`PATCH` on `/api/v1/shipping/methods/`. */
export interface ShippingMethodRequest {
  name: string
  code: string
  description?: string
  is_active: boolean
  display_order: number
}

/**
 * One (zone, method) charge row (`/api/v1/shipping/rates/{id}/`).
 * The backend keeps at most one active rate per zone+method and
 * answers `400` ("An active rate for this zone and method already
 * exists.") when a second one is created.
 */
export interface ShippingRate {
  id: number
  zone: number
  zone_name: string
  method: number
  method_name: string
  base_charge: string | number
  free_shipping_threshold: string | number | null
  is_active: boolean
  created_at: string
  /** Detail payload only. */
  updated_at?: string
}

/** Body of `POST`/`PATCH` on `/api/v1/shipping/rates/`. */
export interface ShippingRateRequest {
  zone: number
  method: number
  /** BDT, `>= 0`. */
  base_charge: number
  /** BDT, `>= 0` when set; `null` disables the free-shipping rule. */
  free_shipping_threshold: number | null
  is_active: boolean
}

/**
 * List query for the three shipping collections. The viewsets expose
 * no `search`/`ordering`/filter backends (probe: `?ordering=` is
 * silently ignored) — lists paginate by `page`/`page_size` only, in
 * model order (`display_order, name` for zones/methods, `zone, method`
 * for rates). Search/sort is done client-side in the admin store.
 */
export interface ShippingListParams {
  page?: number
  page_size?: number
}
// END issue#153 block

// ── SEO suite (issue #155) ──────────────────────────────────────
// BEGIN issue#155 block
// (one delimited block for the SEO surface — src/utils/seo.ts and
// src/utils/sitemap.ts. The payload below is the public
// GET /api/v1/seo/sitemap-urls/ response.)

/** One indexable row of `GET /api/v1/seo/sitemap-urls/`. */
export interface SitemapUrlEntry {
  /** Backend slug; the caller turns it into a storefront URL. */
  slug: string
  /** W3C datetime of the last content change. */
  lastmod: string
}

/**
 * `GET /api/v1/seo/sitemap-urls/` (public, no auth). Active products,
 * categories, brands and published blog posts. `brands` currently maps
 * to no storefront route and is skipped by `sitemapPayloadToEntries`.
 */
export interface SitemapUrlsResponse {
  products: SitemapUrlEntry[]
  categories: SitemapUrlEntry[]
  brands: SitemapUrlEntry[]
  blogs: SitemapUrlEntry[]
}
// END issue#155 block

// ── Company info storefront (issue #159) ────────────────────────
// BEGIN issue#159 block
// (one delimited block for the storefront-facing company info —
// src/api/companySettings.ts `getPublic`.)

/**
 * `GET /api/v1/company-settings/public/` (public, no auth). The
 * storefront-safe subset of the company singleton: never address,
 * contact or tax — those stay staff-only on `/api/v1/company-settings/`
 * and the footer renders its static fallback for them.
 */
export interface PublicCompanySettings {
  name: string
  website: string
  logo_url: string | null
}
// END issue#159 block

// ── Categories import and bulk delete (issue #146) ─────────────
// BEGIN issue#146 block

/** File kinds `POST /api/v1/categories/import-{kind}/` accepts. */
export type CategoryImportKind = 'csv' | 'json' | 'xlsx'

/**
 * `POST /api/v1/categories/import-{kind}/` response. `created_categories`
 * is optional in practice: only the happy path fills it with hierarchy
 * paths such as `Electronics > Phones`.
 */
export interface CategoryImportResult {
  /** Whether the import completed without errors. */
  success: boolean
  /** Number of categories created. */
  created: number
  /** Row-level error messages; empty when `success` is true. */
  errors: string[]
  /** Created categories with their hierarchy paths. */
  created_categories?: string[]
}

/** One deleted category in a `POST /api/v1/categories/bulk-delete/` report. */
export interface CategoryBulkDeleteItem {
  id: number
  name: string
}

/** One skipped category: `reasons` is keyed by reason (`featured`, `products`, `blog_posts`, `subcategories`, `suppliers`, `builder_steps`). */
export interface CategoryBulkDeleteSkipped {
  id: number
  name: string
  reasons: Record<string, string>
}

export interface CategoryBulkDeleteRequest {
  /** At most 100 ids per request. */
  ids: number[]
  /** When true nothing is deleted and the response is the same report. */
  dry_run?: boolean
}

/** The bulk-delete report; `dry_run` echoes whether anything was written. */
export interface CategoryBulkDeleteResponse {
  dry_run: boolean
  deleted: CategoryBulkDeleteItem[]
  skipped: CategoryBulkDeleteSkipped[]
  not_found: number[]
  deleted_count: number
  skipped_count: number
}

// END issue#146 block

// ── Categories menu, ordering and featured (issue #148) ───────
// BEGIN issue#148 block

/** `GET /api/v1/categories/featured/` row (also the feature/unfeature response). */
export interface FeaturedCategory {
  id: number
  name: string
  slug: string | null
  /** Uploaded featured icon URL, `null` when none. */
  featured_icon: string | null
}

/** `POST /api/v1/categories/{id-or-slug}/reorder/` body. */
export interface CategoryReorderRequest {
  display_order: number
}

/** `PATCH /api/v1/categories/featured/reorder/` body; every featured id exactly once. */
export interface FeaturedCategoryReorderRequest {
  category_ids: number[]
}

/** `POST /api/v1/categories/bulk-menu-update/` body (ids and/or slugs). */
export interface CategoryBulkMenuUpdateRequest {
  ids?: number[]
  slugs?: string[]
  show_in_menu: boolean
}

export interface CategoryBulkMenuUpdateResponse {
  updated_count: number
  show_in_menu: boolean
}

/** `GET /api/v1/categories/counts/?ids=` row. */
export interface CategoryCounts {
  id: number
  product_count: number
  subcategory_count: number
}

/** `GET /api/v1/categories/summary/` — counts grouped by hierarchy and menu visibility. */
export interface CategoryStatistics {
  total_categories: number
  root_categories: number
  sub_categories: number
  menu_categories: number
  sub_menu_categories: number
}
// END issue#148 block

// ── Products bulk operations and price history (issue #149) ───
// BEGIN issue#149 block

/** `DiscountTypeEnum` of the discount endpoints. */
export type DiscountType = 'FLAT' | 'PERCENTAGE'

/** Staff discount payload of `PUT /api/v1/products/{id}/discount/` and the bulk set. */
export interface ProductDiscountRequest {
  discount_type: DiscountType
  /** Amount off (FLAT) or percent off (PERCENTAGE). */
  discount_value: string
  /** Scheduled discounts: the first instant it applies. */
  starts_at?: string | null
  /** Scheduled discounts: the instant it stops applying. Give both dates or neither. */
  ends_at?: string | null
}

/** `{ id, name }` rows shared by the bulk reports. */
export interface ProductBulkNameRef {
  id: number
  name: string
}

export interface ProductBulkBrandRef {
  id: number
  name: string
}

export interface ProductBulkBrandUpdateRequest {
  /** 1-100 product ids. */
  product_ids: number[]
  /** An active brand id, or null to clear the brand. */
  brand: number | null
  dry_run?: boolean
}

export interface ProductBulkBrandChange extends ProductBulkNameRef {
  current_brand: ProductBulkBrandRef | null
}

/** All-or-nothing brand change report (`unchanged` rows already carry the brand). */
export interface ProductBulkBrandUpdateResult {
  brand: ProductBulkBrandRef | null
  dry_run: boolean
  to_change: ProductBulkBrandChange[]
  unchanged: ProductBulkNameRef[]
  updated: number
}

export interface ProductBulkWarrantyUpdateRequest {
  /** 1-100 product ids. */
  product_ids: number[]
  /** Short warranty text, or an empty string to clear it. */
  warranty: string
  dry_run?: boolean
}

export interface ProductBulkWarrantyChange extends ProductBulkNameRef {
  current_warranty: string
}

export interface ProductBulkWarrantyUpdateResult {
  warranty: string
  dry_run: boolean
  to_change: ProductBulkWarrantyChange[]
  unchanged: ProductBulkNameRef[]
  updated: number
}

export interface ProductBulkDiscountRequest extends ProductDiscountRequest {
  /** 1-100 product ids. */
  product_ids: number[]
  dry_run?: boolean
}

/** A product that cannot take the discount; the whole request is refused. */
export interface ProductBulkDiscountBlocked extends ProductBulkNameRef {
  reason: string
  message: string
}

export interface ProductBulkDiscountResult {
  dry_run: boolean
  to_change: ProductBulkNameRef[]
  blocked: ProductBulkDiscountBlocked[]
  updated: number
}

export interface ProductIdsRequest {
  /** 1-100 product ids. */
  product_ids: number[]
  dry_run?: boolean
}

export interface ProductBulkDiscountRemoveResult {
  dry_run: boolean
  to_change: ProductBulkNameRef[]
  unchanged: ProductBulkNameRef[]
  updated: number
}

/** One price change of a product (`GET /api/v1/products/{id}/price-history/`, newest first). */
export interface ProductPriceHistoryEntry {
  id: number
  price: string
  changed_at: string
  changed_by: string
}

export interface ProductPriceHistoryParams {
  page?: number
  page_size?: number
}
// END issue#149 block

// ── Catalog quality filters and image loading (issue #151) ────
// BEGIN issue#151 block

/**
 * One product image with its rendition URLs, as `default_image`/`images[]`
 * embed them (`ProductDefaultImage`/`ProductImageDetail`). The rendition
 * widths are not exposed, only the original `width`/`height`.
 */
export interface ProductImageSource {
  /** Full-size image URL. */
  url: string
  /** Small rendition URL (`image_small`), when the payload carries one. */
  small: string | null
  /** Medium rendition URL (`image_medium`), when the payload carries one. */
  medium: string | null
  /** Original pixel dimensions, when the payload carries them. */
  width: number | null
  height: number | null
  alt: string | null
}
// END issue#151 block
