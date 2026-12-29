import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAdminAuthStore } from '@/stores/admin/adminAuth'
import { ADMIN_PERMISSIONS, ADMIN_GROUP_ID, useAdminPermissions } from '@/composables/useAdminPermissions'
import type { AdminUserProfile } from '@/api/types'

function profile(overrides: Partial<AdminUserProfile> = {}): AdminUserProfile {
  return {
    id: 1,
    full_name: 'Staff Member',
    first_name: 'Staff',
    middle_name: null,
    last_name: 'Member',
    email: 'staff@example.com',
    username: 'staff',
    groups: [],
    ...overrides
  }
}

describe('useAdminPermissions', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('trusts the real permissions list and fails closed for unknown codenames', () => {
    const auth = useAdminAuthStore()
    auth.user = profile({
      groups: [ADMIN_GROUP_ID],
      permissions: [ADMIN_PERMISSIONS.approveReview, ADMIN_PERMISSIONS.rejectReview],
      is_superadmin: false
    })

    const { can, permissionSource } = useAdminPermissions()

    expect(permissionSource.value).toBe('permissions')
    expect(can(ADMIN_PERMISSIONS.approveReview)).toBe(true)
    expect(can(ADMIN_PERMISSIONS.deleteProduct)).toBe(false)
    expect(can('not_a_real_permission')).toBe(false)
  })

  it('mirrors Django for superusers: everything is allowed', () => {
    const auth = useAdminAuthStore()
    auth.user = profile({ is_superadmin: true, permissions: [] })

    const { can, permissionSource } = useAdminPermissions()

    expect(permissionSource.value).toBe('superuser')
    expect(can('any.unknown.codename')).toBe(true)
  })

  it('falls back to the admin-group check when the profile has no permissions list', () => {
    const auth = useAdminAuthStore()
    auth.user = profile({ groups: [ADMIN_GROUP_ID] })

    let permissions = useAdminPermissions()
    expect(permissions.permissionSource.value).toBe('groups')
    expect(permissions.can(ADMIN_PERMISSIONS.changeSale)).toBe(true)

    auth.user = profile({ groups: [2] })
    permissions = useAdminPermissions()
    expect(permissions.can(ADMIN_PERMISSIONS.changeSale)).toBe(false)
  })

  it('denies everything without a profile', () => {
    const auth = useAdminAuthStore()
    auth.user = null

    const { can, isAdmin } = useAdminPermissions()

    expect(isAdmin.value).toBe(false)
    expect(can(ADMIN_PERMISSIONS.viewRequestLog)).toBe(false)
  })
})
