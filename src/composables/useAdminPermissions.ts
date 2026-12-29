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
 * `DjangoModelPermissions` (`ModelPermissionAccess`) enforces per HTTP
 * method.
 *
 * Verification pass (issue #170, read-only)
 * ------------------------------------------------------------------------
 * Every codename below was re-verified against the backend sources
 * (`Ecommerce-Backend`: each model's `Meta.permissions`, each viewset's
 * `custom_permissions` map and `permission_classes`) and cross-checked
 * against the deployed OpenAPI `/schema/` operation descriptions (which
 * name codenames such as `product_api.set_product_discount`,
 * `email_api.send_email_campaign`, `sms_api.check_sms_delivery`).
 *
 * One inferred entry was **corrected** in that pass: roles are plain
 * `django.contrib.auth.models.Group` rows (`GroupViewSet.queryset`), so
 * `ModelPermissionAccess` resolves their app label to `auth` — the
 * enforced codenames are `auth.{add,change,delete,view}_group`, not the
 * `user_api.*_group` strings earlier copies assumed. User codenames stay
 * `user_api.*_user` (`user_api.models.user.User`).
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

  // ── product_api — verified custom entries (issue #170) ───────
  /** Set/remove single and bulk discounts (custom `Product.Meta.permissions`). */
  setProductDiscount: 'product_api.set_product_discount',
  /** Brand rows (standard model permissions; used by brand maintenance). */
  changeBrand: 'product_api.change_brand',
  viewProduct: 'product_api.view_product',

  // ── sale_api — verified custom entries (issue #170) ───────────
  /** Staff invoice/packing-slip PDFs (`GET /sales/{id}/invoice|packing-slip/`). */
  viewSale: 'sale_api.view_sale',

  // ── customer_api — verified custom entries (issue #170) ───────
  /** One-way customer→staff conversion (custom `CustomerProfile.Meta.permissions`). */
  convertCustomerToStaff: 'customer_api.convert_customer_to_staff',
  changeCustomerPhone: 'customer_api.change_customer_phone',

  // ── blog_api (issue #170 verification) ────────────────────────
  addBlogPost: 'blog_api.add_blogpost',
  changeBlogPost: 'blog_api.change_blogpost',
  deleteBlogPost: 'blog_api.delete_blogpost',
  /** Publish/unpublish posts (custom `BlogPost.Meta.permissions`). */
  publishBlogPost: 'blog_api.publish_blog_post',
  unpublishBlogPost: 'blog_api.unpublish_blog_post',
  addBlogTag: 'blog_api.add_blogtag',
  changeBlogTag: 'blog_api.change_blogtag',
  deleteBlogTag: 'blog_api.delete_blogtag',

  // ── cms_api (issue #170 verification) ─────────────────────────
  viewCmsPage: 'cms_api.view_cmspage',
  addCmsPage: 'cms_api.add_cmspage',
  changeCmsPage: 'cms_api.change_cmspage',
  deleteCmsPage: 'cms_api.delete_cmspage',
  /** Publish/unpublish/rollback and archive/restore (custom `CmsPage.Meta.permissions`). */
  publishCmsPage: 'cms_api.publish_cms_page',
  unpublishCmsPage: 'cms_api.unpublish_cms_page',
  archiveCmsPage: 'cms_api.archive_cms_page',
  addCmsSection: 'cms_api.add_cmssection',
  changeCmsSection: 'cms_api.change_cmssection',
  deleteCmsSection: 'cms_api.delete_cmssection',
  publishCmsSection: 'cms_api.publish_cms_section',
  unpublishCmsSection: 'cms_api.unpublish_cms_section',
  archiveCmsSection: 'cms_api.archive_cms_section',
  /** Every CMS navigation op (custom `CmsNavigationMenu.Meta.permissions`). */
  manageCmsNavigation: 'cms_api.manage_cms_navigation',
  /** Every CMS media/config op (custom `CmsMediaConfig.Meta.permissions`). */
  manageCmsMedia: 'cms_api.manage_cms_media',

  // ── email_api (issue #170 verification) ───────────────────────
  addEmailTemplate: 'email_api.add_emailtemplate',
  changeEmailTemplate: 'email_api.change_emailtemplate',
  deleteEmailTemplate: 'email_api.delete_emailtemplate',
  addEmailCampaign: 'email_api.add_emailcampaign',
  changeEmailCampaign: 'email_api.change_emailcampaign',
  /** Send, schedule, cancel and test-send (custom `EmailCampaign.Meta.permissions`). */
  sendEmailCampaign: 'email_api.send_email_campaign',
  addEmailContactList: 'email_api.add_emailcontactlist',
  changeEmailContactList: 'email_api.change_emailcontactlist',
  deleteEmailContactList: 'email_api.delete_emailcontactlist',
  addEmailDoNotMessage: 'email_api.add_emaildonotmessage',
  deleteEmailDoNotMessage: 'email_api.delete_emaildonotmessage',
  /** `POST /email-logs/send-test/` (custom `EmailLog.Meta.permissions`). */
  sendTestEmail: 'email_api.send_test_email',
  addOrderNotificationRecipient: 'email_api.add_ordernotificationrecipient',
  changeOrderNotificationRecipient: 'email_api.change_ordernotificationrecipient',
  deleteOrderNotificationRecipient: 'email_api.delete_ordernotificationrecipient',

  // ── sms_api (issue #170 verification) ─────────────────────────
  addSmsTemplate: 'sms_api.add_smstemplate',
  changeSmsTemplate: 'sms_api.change_smstemplate',
  deleteSmsTemplate: 'sms_api.delete_smstemplate',
  addSmsCampaign: 'sms_api.add_smscampaign',
  changeSmsCampaign: 'sms_api.change_smscampaign',
  /** Send, schedule, cancel and test-send (custom `SmsCampaign.Meta.permissions`). */
  sendSmsCampaign: 'sms_api.send_sms_campaign',
  addSmsContactList: 'sms_api.add_smscontactlist',
  changeSmsContactList: 'sms_api.change_smscontactlist',
  deleteSmsContactList: 'sms_api.delete_smscontactlist',
  addSmsDoNotMessage: 'sms_api.add_smsdonotmessage',
  deleteSmsDoNotMessage: 'sms_api.delete_smsdonotmessage',
  /** `POST /sms-logs/send-test/` (custom `SmsLog.Meta.permissions`). */
  sendTestSms: 'sms_api.send_test_sms',
  /** `POST /sms-logs/{id}/check-status/` (custom `SmsLog.Meta.permissions`). */
  checkSmsDelivery: 'sms_api.check_sms_delivery',

  // ── content_security_api (issue #170 verification) ────────────
  // Rule CRUD is plain model permissioning per family (ModelPermissionAccess).
  viewKeywordRule: 'content_security_api.view_keywordrule',
  addKeywordRule: 'content_security_api.add_keywordrule',
  changeKeywordRule: 'content_security_api.change_keywordrule',
  deleteKeywordRule: 'content_security_api.delete_keywordrule',
  viewDomainRule: 'content_security_api.view_domainrule',
  addDomainRule: 'content_security_api.add_domainrule',
  changeDomainRule: 'content_security_api.change_domainrule',
  deleteDomainRule: 'content_security_api.delete_domainrule',
  viewHiddenContentRule: 'content_security_api.view_hiddencontentrule',
  addHiddenContentRule: 'content_security_api.add_hiddencontentrule',
  changeHiddenContentRule: 'content_security_api.change_hiddencontentrule',
  deleteHiddenContentRule: 'content_security_api.delete_hiddencontentrule',
  viewObfuscationRule: 'content_security_api.view_obfuscationrule',
  addObfuscationRule: 'content_security_api.add_obfuscationrule',
  changeObfuscationRule: 'content_security_api.change_obfuscationrule',
  deleteObfuscationRule: 'content_security_api.delete_obfuscationrule',
  viewRedirectRule: 'content_security_api.view_redirectrule',
  addRedirectRule: 'content_security_api.add_redirectrule',
  changeRedirectRule: 'content_security_api.change_redirectrule',
  deleteRedirectRule: 'content_security_api.delete_redirectrule',
  viewHtmlTagRule: 'content_security_api.view_htmltagrule',
  addHtmlTagRule: 'content_security_api.add_htmltagrule',
  changeHtmlTagRule: 'content_security_api.change_htmltagrule',
  deleteHtmlTagRule: 'content_security_api.delete_htmltagrule',
  viewHtmlAttributeRule: 'content_security_api.view_htmlattributerule',
  addHtmlAttributeRule: 'content_security_api.add_htmlattributerule',
  changeHtmlAttributeRule: 'content_security_api.change_htmlattributerule',
  deleteHtmlAttributeRule: 'content_security_api.delete_htmlattributerule',
  /** Run/rescan scans (custom `ContentScan.Meta.permissions`). */
  runContentScan: 'content_security_api.run_content_scan',
  /** Findings triage (custom `ContentScanFinding.Meta.permissions`). */
  reviewContentScanFinding: 'content_security_api.review_content_scan_finding',
  resolveContentScanFinding: 'content_security_api.resolve_content_scan_finding',

  // ── shipping_api (issue #170 verification) ────────────────────
  addShippingZone: 'shipping_api.add_shippingzone',
  changeShippingZone: 'shipping_api.change_shippingzone',
  deleteShippingZone: 'shipping_api.delete_shippingzone',
  addShippingMethod: 'shipping_api.add_shippingmethod',
  changeShippingMethod: 'shipping_api.change_shippingmethod',
  deleteShippingMethod: 'shipping_api.delete_shippingmethod',
  addShippingRate: 'shipping_api.add_shippingrate',
  changeShippingRate: 'shipping_api.change_shippingrate',
  deleteShippingRate: 'shipping_api.delete_shippingrate',

  // ── price_watch_api (issue #170 verification) ─────────────────
  addCompetitor: 'price_watch_api.add_competitor',
  changeCompetitor: 'price_watch_api.change_competitor',
  deleteCompetitor: 'price_watch_api.delete_competitor',
  addCompetitorProductLink: 'price_watch_api.add_competitorproductlink',
  changeCompetitorProductLink: 'price_watch_api.change_competitorproductlink',
  deleteCompetitorProductLink: 'price_watch_api.delete_competitorproductlink',
  /** Queue a competitor price refresh (custom `CompetitorProductLink.Meta.permissions`). */
  refreshCompetitorPrices: 'price_watch_api.refresh_competitor_prices',

  // ── meta_api / inventory_api (issue #170 verification) ─────────
  /** Every company-settings op (custom `CompanySettings.Meta.permissions`). */
  manageCompanySettings: 'meta_api.manage_company_settings',
  /** Manual stock adjustment (ADJUSTMENT/MANUAL movement). */
  addInventoryMovement: 'inventory_api.add_inventorymovement',

  // ── request_log_api payload fields (custom Meta permissions) ──
  viewRequestLogRequestPayload: 'request_log_api.view_request_log_request_payload',
  viewRequestLogResponsePayload: 'request_log_api.view_request_log_response_payload',
  viewRequestLogErrorDetails: 'request_log_api.view_request_log_error_details',
  viewRequestLogTraceback: 'request_log_api.view_request_log_traceback',

  // ── user_api / auth (issue #170 verification) ─────────────────
  viewUser: 'user_api.view_user',
  addUser: 'user_api.add_user',
  changeUser: 'user_api.change_user',
  deleteUser: 'user_api.delete_user',
  /** Staff credential actions (custom `User.Meta.permissions`). */
  changeUserEmail: 'user_api.change_user_email',
  changeUserUsername: 'user_api.change_user_username',
  changeUserPassword: 'user_api.change_user_password',
  assignUserRole: 'user_api.assign_user_role',
  removeUserRole: 'user_api.remove_user_role',
  /**
   * Roles are `django.contrib.auth.models.Group` rows, so the enforced
   * codenames carry the **`auth`** app label (`GroupViewSet.queryset` →
   * `ModelPermissionAccess`). Corrected in the issue #170 verification
   * pass from the earlier inferred `user_api.*_group` strings.
   */
  viewGroup: 'auth.view_group',
  addGroup: 'auth.add_group',
  changeGroup: 'auth.change_group',
  deleteGroup: 'auth.delete_group',

  // ── banner_api (issue #174 verification) ───────────────────────
  /**
   * Note: the banner/placement viewsets run on `IsAuthenticated` only
   * (`PublicReadPermissionMixin` + the default permission class), so the
   * backend enforces no model permission on these writes today. The
   * standard model codenames below exist in the registry and gate the
   * admin UI (superusers and granted roles see the buttons); the backend
   * stays authoritative either way.
   */
  addBanner: 'banner_api.add_banner',
  changeBanner: 'banner_api.change_banner',
  deleteBanner: 'banner_api.delete_banner',
  addBannerPlacement: 'banner_api.add_bannerplacement',
  changeBannerPlacement: 'banner_api.change_bannerplacement',
  deleteBannerPlacement: 'banner_api.delete_bannerplacement',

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
