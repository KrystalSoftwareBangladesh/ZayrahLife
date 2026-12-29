import { defineStore } from 'pinia'
import { ref } from 'vue'
import { usersApi } from '@/api/users'
import { permissionsApi, rolesApi } from '@/api/roles'
import { ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type {
  AdminChangeUserEmailRequest,
  AdminChangeUserPasswordRequest,
  AdminChangeUserUsernameRequest,
  AdminUserCreateRequest,
  AdminUserListParams,
  AdminUserListRow,
  AdminUserUpdateRequest,
  ApiError,
  PermissionEntry,
  RoleCreateUpdateRequest,
  RoleRecord
} from '@/api/types'

// ── Users & roles admin (issue #150) ───────────────────────────

/**
 * Permission codenames behind the users/roles actions.
 *
 * Issue #170: the literals that used to live here are now centralised in
 * {@link ADMIN_PERMISSIONS} (verified against the backend — roles are
 * `django.contrib.auth` `Group` rows, so their codenames carry the `auth`
 * app label, not `user_api`). This alias keeps the existing page imports
 * working; prefer `ADMIN_PERMISSIONS` for new code. `can()` stays
 * fail-closed for typo'd codenames and lets superusers through.
 */
export const USER_ADMIN_PERMISSIONS = {
  addUser: ADMIN_PERMISSIONS.addUser,
  changeUser: ADMIN_PERMISSIONS.changeUser,
  deleteUser: ADMIN_PERMISSIONS.deleteUser,
  addGroup: ADMIN_PERMISSIONS.addGroup,
  changeGroup: ADMIN_PERMISSIONS.changeGroup,
  deleteGroup: ADMIN_PERMISSIONS.deleteGroup
} as const

function errorMessage(err: ApiError, fallback: string): string {
  return err.message || fallback
}

export const useUserStore = defineStore('adminUsers', () => {
  const users = ref<AdminUserListRow[]>([])
  const roles = ref<RoleRecord[]>([])
  const permissions = ref<PermissionEntry[]>([])
  const loading = ref(false)
  const rolesLoading = ref(false)
  const permissionsLoading = ref(false)
  const error = ref<string | null>(null)
  const filters = ref<AdminUserListParams>({})
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })

  async function fetchUsers(params: AdminUserListParams = {}): Promise<void> {
    loading.value = true
    error.value = null

    const merged: AdminUserListParams = { ...filters.value, ...params }
    if (merged.page === undefined) merged.page = pagination.value.page
    if (merged.page_size === undefined) merged.page_size = pagination.value.pageSize

    try {
      const response = await usersApi.list(merged)
      users.value = response.results
      pagination.value = {
        count: response.count,
        page: merged.page ?? 1,
        pageSize: merged.page_size ?? 20,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      users.value = []
      error.value = errorMessage(err as ApiError, 'Failed to fetch users')
    } finally {
      loading.value = false
    }
  }

  /** Applies the list filters (search / role / duplicates) and reloads page 1. */
  async function applyFilters(next: AdminUserListParams): Promise<void> {
    filters.value = { ...next }
    pagination.value.page = 1
    await fetchUsers({ page: 1 })
  }

  async function fetchRoles(): Promise<void> {
    rolesLoading.value = true
    try {
      const response = await rolesApi.list({ page: 1, page_size: 100 })
      roles.value = response.results
    } catch (err) {
      roles.value = []
      error.value = errorMessage(err as ApiError, 'Failed to fetch roles')
    } finally {
      rolesLoading.value = false
    }
  }

  /** The read-only permission reference (roles editor uses it too). */
  async function fetchPermissions(): Promise<void> {
    permissionsLoading.value = true
    try {
      const items: PermissionEntry[] = []
      let page = 1
      let hasNext = true
      while (hasNext && page <= 20) {
        const response = await permissionsApi.list({ page, page_size: 100 })
        items.push(...response.results)
        hasNext = !!response.next
        page += 1
      }
      permissions.value = items
    } catch (err) {
      permissions.value = []
      error.value = errorMessage(err as ApiError, 'Failed to fetch permissions')
    } finally {
      permissionsLoading.value = false
    }
  }

  async function createUser(data: AdminUserCreateRequest): Promise<AdminUserListRow | null> {
    loading.value = true
    error.value = null
    try {
      await usersApi.create(data)
      await fetchUsers({ page: 1 })
      return users.value.find(user => user.username === data.username) ?? null
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to create the user')
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateUser(id: number, data: AdminUserUpdateRequest): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      await usersApi.update(id, data)
      await fetchUsers()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to update the user')
      return false
    } finally {
      loading.value = false
    }
  }

  async function deleteUser(id: number): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      await usersApi.remove(id)
      users.value = users.value.filter(user => user.id !== id)
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to delete the user')
      return false
    } finally {
      loading.value = false
    }
  }

  async function assignUserRole(userId: number, roleId: number): Promise<boolean> {
    error.value = null
    try {
      await usersApi.assignRole(userId, { role_id: roleId })
      await fetchUsers()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to assign the role')
      return false
    }
  }

  async function removeUserRole(userId: number, roleId: number): Promise<boolean> {
    error.value = null
    try {
      await usersApi.removeRole(userId, { role_id: roleId })
      await fetchUsers()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to remove the role')
      return false
    }
  }

  async function changeUserPassword(id: number, data: AdminChangeUserPasswordRequest): Promise<boolean> {
    error.value = null
    try {
      await usersApi.changeUserPassword(id, data)
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to change the password')
      return false
    }
  }

  async function changeUserUsername(id: number, data: AdminChangeUserUsernameRequest): Promise<boolean> {
    error.value = null
    try {
      await usersApi.changeUsername(id, data)
      await fetchUsers()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to change the username')
      return false
    }
  }

  async function changeUserEmail(id: number, data: AdminChangeUserEmailRequest): Promise<boolean> {
    error.value = null
    try {
      await usersApi.changeEmail(id, data)
      await fetchUsers()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to change the e-mail')
      return false
    }
  }

  async function createRole(data: RoleCreateUpdateRequest): Promise<boolean> {
    rolesLoading.value = true
    error.value = null
    try {
      await rolesApi.create(data)
      await fetchRoles()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to create the role')
      return false
    } finally {
      rolesLoading.value = false
    }
  }

  async function updateRole(id: number, data: RoleCreateUpdateRequest): Promise<boolean> {
    rolesLoading.value = true
    error.value = null
    try {
      await rolesApi.update(id, data)
      await fetchRoles()
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to update the role')
      return false
    } finally {
      rolesLoading.value = false
    }
  }

  async function deleteRole(id: number): Promise<boolean> {
    rolesLoading.value = true
    error.value = null
    try {
      await rolesApi.remove(id)
      roles.value = roles.value.filter(role => role.id !== id)
      return true
    } catch (err) {
      error.value = errorMessage(err as ApiError, 'Failed to delete the role')
      return false
    } finally {
      rolesLoading.value = false
    }
  }

  function clearError(): void {
    error.value = null
  }

  return {
    users,
    roles,
    permissions,
    loading,
    rolesLoading,
    permissionsLoading,
    error,
    filters,
    pagination,
    fetchUsers,
    applyFilters,
    fetchRoles,
    fetchPermissions,
    createUser,
    updateUser,
    deleteUser,
    assignUserRole,
    removeUserRole,
    changeUserPassword,
    changeUserUsername,
    changeUserEmail,
    createRole,
    updateRole,
    deleteRole,
    clearError
  }
})

export default useUserStore
