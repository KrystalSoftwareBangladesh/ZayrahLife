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
}

export interface CategoryCreateRequest {
  name: string
  slug?: string
  description?: string | null
  parent?: number | null
}

export interface CategoryUpdateRequest {
  name?: string
  slug?: string
  description?: string | null
  parent?: number | null
}

export interface CategoryListParams {
  page?: number
  page_size?: number
  search?: string
  ordering?: string
  parent?: number
  is_active?: boolean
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
