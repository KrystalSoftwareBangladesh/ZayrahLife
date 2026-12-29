import { computed } from 'vue'
import { useAdminAuthStore } from '@/stores/admin/adminAuth'
import type { AdminUserProfile, UserProfile } from '@/api/types'

/**
 * Shared permission seam for admin surfaces.
 *
 * Contract (resolved in issue #123, read-only against the backend)
 * ------------------------------------------------------------------------
 * `GET /api/v1/users/me/` is served by `UserProfileView` with
 * `UserProfileSerializer` (`user_api/serializers/user.py`), which DOES
 * expose permission data — #87's "the API exposes no permissions" is
 * outdated. The rendered profile carries:
 *
 * - `permissions`: `sorted(user.get_all_permissions())` — a list of
 *   Django `"app_label.codename"` strings (superusers receive every
 *   permission in the registry);
 * - `role` and `is_superadmin` (the serializer renames `is_superuser`).
 *
 * `can(codename)` therefore answers with the real list when the profile
 * carries one, mirroring the backend's `ModelPermissionAccess`
 * (`DjangoModelPermissions`) and its per-action `custom_permissions`:
 *
 * 1. Superuser (`is_superadmin`) → `true`. This mirrors Django's
 *    `ModelBackend.has_perm`, which short-circuits for superusers, and
 *    keeps full admins behaviourally unchanged.
 * 2. `permissions` list present → membership, **fail-closed**: a
 *    codename the list does not contain (including a typo) is denied.
 * 3. No `permissions` field (older cached profile) → the documented
 *    group fallback of `useAdminAuthStore.isAdmin`: admin-group members
 *    may do everything, everyone else nothing.
 *
 * All entries in {@link ADMIN_PERMISSIONS} are verified against the
 * backend: custom ones come from model `Meta.permissions` /
 * `custom_permissions` mappings, the rest are the standard Django
 * `add_/change_/delete_/view_<model>` permissions the backend's
 * `DjangoModelPermissions` enforces per HTTP method.
 *
 * Usage example (gating a destructive action):
 * ```ts
 * const { can } = useAdminPermissions()
 * v-if="can(ADMIN_PERMISSIONS.deleteSupplier)"
 * ```
 */

/** Group id that `useAdminAuthStore.isAdmin` treats as the admin group. */
export const ADMIN_GROUP_ID = 1

export const ADMIN_PERMISSIONS = {
  // ── review_api ────────────────────────────────────────────────
  /** Approve product reviews (custom `Review.Meta.permissions`). */
  approveReview: 'review_api.approve_review',
  /** Reject product reviews (custom `Review.Meta.permissions`). */
  rejectReview: 'review_api.reject_review',

  // ── campaign_api ──────────────────────────────────────────────
  addCampaign: 'campaign_api.add_campaign',
  changeCampaign: 'campaign_api.change_campaign',
  deleteCampaign: 'campaign_api.delete_campaign',
  /** Publish campaigns (custom `Campaign.Meta.permissions`). */
  publishCampaign: 'campaign_api.publish_campaign',
  /** Cancel campaigns (custom `Campaign.Meta.permissions`). */
  cancelCampaign: 'campaign_api.cancel_campaign',

  // ── product_api (standard model permissions) ──────────────────
  addProduct: 'product_api.add_product',
  changeProduct: 'product_api.change_product',
  deleteProduct: 'product_api.delete_product',
  addProductVariant: 'product_api.add_productvariant',
  changeProductVariant: 'product_api.change_productvariant',
  deleteProductVariant: 'product_api.delete_productvariant',
  addProductImage: 'product_api.add_productimage',
  /** Replace/set-default/reorder/recalculate-resolutions (custom map). */
  changeProductImage: 'product_api.change_productimage',
  deleteProductImage: 'product_api.delete_productimage',
  addAttribute: 'product_api.add_attribute',
  changeAttribute: 'product_api.change_attribute',
  deleteAttribute: 'product_api.delete_attribute',
  addAttributeValue: 'product_api.add_attributevalue',
  changeAttributeValue: 'product_api.change_attributevalue',
  deleteAttributeValue: 'product_api.delete_attributevalue',

  // ── category_api (explicit `custom_permissions` map) ───────────
  addCategory: 'category_api.add_category',
  changeCategory: 'category_api.change_category',
  deleteCategory: 'category_api.delete_category',

  // ── supplier_api ──────────────────────────────────────────────
  addSupplier: 'supplier_api.add_supplier',
  changeSupplier: 'supplier_api.change_supplier',
  deleteSupplier: 'supplier_api.delete_supplier',

  // ── purchase_api ──────────────────────────────────────────────
  addPurchase: 'purchase_api.add_purchase',
  changePurchase: 'purchase_api.change_purchase',
  deletePurchase: 'purchase_api.delete_purchase',

  // ── sale_api ──────────────────────────────────────────────────
  addSale: 'sale_api.add_sale',
  changeSale: 'sale_api.change_sale',
  deleteSale: 'sale_api.delete_sale',
  /** Mark a COD sale paid (custom `mark_cod_paid` action). */
  collectSalePayment: 'sale_api.collect_sale_payment',
  addPaymentMethod: 'sale_api.add_paymentmethod',
  changePaymentMethod: 'sale_api.change_paymentmethod',
  deletePaymentMethod: 'sale_api.delete_paymentmethod',

  // ── customer_api ──────────────────────────────────────────────
  viewCustomer: 'customer_api.view_customerprofile',
  addCustomer: 'customer_api.add_customerprofile',
  changeCustomer: 'customer_api.change_customerprofile',
  deleteCustomer: 'customer_api.delete_customerprofile',

  // ── product_question_api ──────────────────────────────────────
  addProductQuestion: 'product_question_api.add_productquestion',
  /** Answer, publish and hide questions (custom action mapping). */
  changeProductQuestion: 'product_question_api.change_productquestion',
  deleteProductQuestion: 'product_question_api.delete_productquestion',

  // ── account_api / transaction_api ─────────────────────────────
  addAccount: 'account_api.add_chartofaccount',
  changeAccount: 'account_api.change_chartofaccount',
  deleteAccount: 'account_api.delete_chartofaccount',
  addTransaction: 'transaction_api.add_accountingtransaction',
  changeTransaction: 'transaction_api.change_accountingtransaction',
  deleteTransaction: 'transaction_api.delete_accountingtransaction',

  // ── Read-only system surfaces ─────────────────────────────────
  /** Both analytics reports (custom `view_analytics_report`). */
  viewAnalyticsReport: 'analytics_api.view_analytics_report',
  viewRequestLog: 'request_log_api.view_requestlog',
  viewInventoryMovement: 'inventory_api.view_inventorymovement'
} as const

export type AdminPermissionCodename = string

type PermissionAwareProfile = UserProfile & Partial<AdminUserProfile>

/**
 * Read the `permissions` hook from a profile.
 * Returns a validated string list, or `null` when the field is absent or
 * malformed (in which case callers fall back to the group check).
 */
function readPermissionList(user: PermissionAwareProfile | null): string[] | null {
  const candidate = user?.permissions
  if (!Array.isArray(candidate)) return null
  const strings = candidate.filter((item): item is string => typeof item === 'string')
  return strings.length === candidate.length ? strings : null
}

export function useAdminPermissions() {
  const adminAuth = useAdminAuthStore()

  const profile = computed<PermissionAwareProfile | null>(() => adminAuth.user)

  /** The profile's `permissions` list, or `null` when the API omits it. */
  const permissionList = computed(() => readPermissionList(profile.value))

  /** Superuser flag (`is_superadmin` in the rendered profile). */
  const isSuperadmin = computed(() => profile.value?.is_superadmin === true)

  /** Where the current decision comes from. */
  const permissionSource = computed<'superuser' | 'permissions' | 'groups'>(() => {
    if (isSuperadmin.value) return 'superuser'
    return permissionList.value ? 'permissions' : 'groups'
  })

  /** Mirrors `useAdminAuthStore.isAdmin` (admin group membership). */
  const isAdmin = computed(() => adminAuth.user?.groups?.includes(ADMIN_GROUP_ID) ?? false)

  /** May the current user perform `app_label.codename`? */
  function can(codename: AdminPermissionCodename): boolean {
    if (isSuperadmin.value) return true
    const list = permissionList.value
    if (list) return list.includes(codename)
    return isAdmin.value
  }

  /** Negation of {@link can}, for disabled-button bindings. */
  function cannot(codename: AdminPermissionCodename): boolean {
    return !can(codename)
  }

  return {
    isAdmin,
    isSuperadmin,
    permissionList,
    permissionSource,
    can,
    cannot
  }
}

export default useAdminPermissions
