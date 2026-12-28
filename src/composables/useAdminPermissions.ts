import { computed } from 'vue'
import { useAdminAuthStore } from '@/stores/admin/adminAuth'
import type { UserProfile } from '@/api/types'

/**
 * Shared permission seam for admin surfaces.
 *
 * Contract
 * --------
 * `can(codename)` answers "may the current admin user perform the Django
 * permission `app_label.codename`?" using the best data the API provides:
 *
 * 1. If the `GET /api/v1/users/me/` profile carries a `permissions` list (an
 *    array of `app_label.codename` strings), that list is authoritative: the
 *    codename must be present for `can()` to return `true` (fail closed).
 *    This hook is ready for the day the backend adds the field — nothing else
 *    has to change at the call sites.
 * 2. Today the profile does NOT expose permissions. The verified `UserProfile`
 *    shape is `{ id, full_name, first_name, middle_name, last_name, email,
 *    username, groups: number[] }` (frontend `src/api/types.ts`, backend
 *    OpenAPI schema and `docs/api/endpoints.md` all agree): only numeric group
 *    ids, no permission or role list. In that case `can()` falls back to the
 *    admin-group check already used by `useAdminAuthStore.isAdmin`:
 *    `groups.includes(ADMIN_GROUP_ID)` — admins may do everything, everyone
 *    else nothing.
 *
 * Known codenames (from the backend's Django permission convention):
 * - `review_api.approve_review`      approve/reject product reviews
 * - `campaign_api.publish_campaign`  publish campaigns
 * - `product_api.change_product`     edit products
 *
 * The remaining entries in {@link ADMIN_PERMISSIONS} follow the same
 * `app_label.codename` convention but are NOT yet verified against the
 * backend (the profile exposes no permission data today). They are inert
 * while the group fallback is in effect; confirm them with the backend
 * before `users/me` starts returning a permissions list, otherwise a wrong
 * codename will deny access fail-closed once that list becomes authoritative.
 *
 * Usage example (gating a destructive action):
 * ```ts
 * const { can } = useAdminPermissions()
 * if (!can(ADMIN_PERMISSIONS.deleteSale)) return false
 * ```
 */

/** Group id that `useAdminAuthStore.isAdmin` treats as the admin group. */
export const ADMIN_GROUP_ID = 1

export const ADMIN_PERMISSIONS = {
  /** Approve/reject product reviews (verified with the backend convention). */
  approveReview: 'review_api.approve_review',
  /** Publish campaigns (verified with the backend convention). */
  publishCampaign: 'campaign_api.publish_campaign',
  /** Edit products (verified with the backend convention). */
  changeProduct: 'product_api.change_product',
  /** Change sales orders (unverified — convention only, see module docs). */
  changeSale: 'sales_api.change_sale',
  /** Delete sales orders (unverified — convention only, see module docs). */
  deleteSale: 'sales_api.delete_sale',
  /** Delete suppliers (unverified — convention only, see module docs). */
  deleteSupplier: 'supplier_api.delete_supplier'
} as const

export type AdminPermissionCodename = string

type PermissionAwareProfile = UserProfile & { permissions?: unknown }

/**
 * Read the optional `permissions` hook from a profile.
 * Returns a validated string list, or `null` when the field is absent or
 * malformed (in which case callers fall back to the group check).
 */
function readPermissionList(user: UserProfile | null): string[] | null {
  const candidate = (user as PermissionAwareProfile | null)?.permissions
  if (!Array.isArray(candidate)) return null
  const strings = candidate.filter((item): item is string => typeof item === 'string')
  return strings.length === candidate.length ? strings : null
}

export function useAdminPermissions() {
  const adminAuth = useAdminAuthStore()

  /** The future `permissions` list hook, or `null` when the API omits it. */
  const permissionList = computed(() => readPermissionList(adminAuth.user))

  /** Where the current decision comes from: real list vs. group fallback. */
  const permissionSource = computed<'permissions' | 'groups'>(() =>
    permissionList.value ? 'permissions' : 'groups'
  )

  /** Mirrors `useAdminAuthStore.isAdmin` (admin group membership). */
  const isAdmin = computed(() => adminAuth.user?.groups?.includes(ADMIN_GROUP_ID) ?? false)

  /** May the current user perform `app_label.codename`? */
  function can(codename: AdminPermissionCodename): boolean {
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
    permissionList,
    permissionSource,
    can,
    cannot
  }
}

export default useAdminPermissions
