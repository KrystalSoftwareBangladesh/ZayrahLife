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

export interface ProductList {
  id: number
  name: string
  category: string
  current_selling_price: string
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

export interface ApiError {
  message: string
  status: number
  data?: unknown
}
