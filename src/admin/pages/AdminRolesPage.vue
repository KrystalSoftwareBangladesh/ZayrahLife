<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import RoleFormModal from '@/components/admin/users/RoleFormModal.vue'
import PermissionReference from '@/components/admin/users/PermissionReference.vue'
import type { RoleCreateUpdateRequest, RoleRecord } from '@/api/types'
import { USER_ADMIN_PERMISSIONS, useUserStore } from '@/stores/admin/userStore'
import { useAdminPermissions } from '@/composables/useAdminPermissions'
import ErrorState from '@/components/common/ErrorState.vue'
import EmptyState from '@/components/common/EmptyState.vue'

/**
 * Roles admin (issue #150): CRUD on `/api/v1/roles/` (Django groups with
 * their permission set) plus the read-only `/api/v1/permissions/` reference.
 */

const userStore = useUserStore()
const { can } = useAdminPermissions()

const showRoleForm = ref(false)
const editingRole = ref<RoleRecord | null>(null)
const rolePendingDeletion = ref<RoleRecord | null>(null)

const canAddRole = computed(() => can(USER_ADMIN_PERMISSIONS.addGroup))
const canChangeRole = computed(() => can(USER_ADMIN_PERMISSIONS.changeGroup))
const canDeleteRole = computed(() => can(USER_ADMIN_PERMISSIONS.deleteGroup))

function openCreate(): void {
  editingRole.value = null
  showRoleForm.value = true
}

function openEdit(role: RoleRecord): void {
  editingRole.value = role
  showRoleForm.value = true
}

async function submitRole(payload: RoleCreateUpdateRequest): Promise<void> {
  const succeeded = editingRole.value
    ? await userStore.updateRole(editingRole.value.id, payload)
    : await userStore.createRole(payload)
  if (succeeded) showRoleForm.value = false
}

async function confirmDelete(): Promise<void> {
  const role = rolePendingDeletion.value
  rolePendingDeletion.value = null
  if (!role) return
  await userStore.deleteRole(role.id)
}

onMounted(() => {
  void userStore.fetchRoles()
  void userStore.fetchPermissions()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Roles</h1>
        <p class="text-gray-500 text-sm">Roles and their permission sets</p>
      </div>
      <button
        v-if="canAddRole"
        class="px-4 py-2 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700"
        @click="openCreate"
      >
        + Create Role
      </button>
    </div>

    <div class="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div v-if="userStore.rolesLoading && userStore.roles.length === 0" class="p-12 text-center text-gray-500">
        Loading roles...
      </div>
      <ErrorState
        v-else-if="userStore.error && userStore.roles.length === 0"
        :message="userStore.error"
        @retry="userStore.fetchRoles()"
      />
      <EmptyState
        v-else-if="userStore.roles.length === 0"
        title="No roles yet."
        description="Create the first role to group permissions."
      />
      <table v-else class="w-full">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Permissions</th>
            <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="role in userStore.roles" :key="role.id" class="hover:bg-gray-50">
            <td class="px-4 py-3">
              <div class="font-medium text-gray-900">{{ role.name }}</div>
              <div class="text-xs text-gray-500">Group #{{ role.id }}</div>
            </td>
            <td class="px-4 py-3">
              <div class="flex flex-wrap gap-1 max-w-xl">
                <span
                  v-for="permission in role.permissions.slice(0, 6)"
                  :key="permission.id"
                  class="px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-600 font-mono"
                >
                  {{ permission.codename }}
                </span>
                <span v-if="role.permissions.length > 6" class="px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-500">
                  +{{ role.permissions.length - 6 }} more
                </span>
                <span v-if="role.permissions.length === 0" class="text-xs text-gray-400">No permissions</span>
              </div>
            </td>
            <td class="px-4 py-3">
              <div class="flex justify-end gap-2">
                <button
                  v-if="canChangeRole"
                  class="px-2.5 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  @click="openEdit(role)"
                >
                  Edit
                </button>
                <button
                  v-if="canDeleteRole"
                  class="px-2.5 py-1.5 text-xs font-medium rounded-md border border-red-200 text-red-700 hover:bg-red-50"
                  @click="rolePendingDeletion = role"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <PermissionReference
      :permissions="userStore.permissions"
      :loading="userStore.permissionsLoading"
      :error="userStore.error"
    />

    <RoleFormModal
      :show="showRoleForm"
      :role="editingRole"
      :permissions="userStore.permissions"
      :saving="userStore.rolesLoading"
      @close="showRoleForm = false"
      @submit="submitRole"
    >
      <template #error>
        <p v-if="userStore.error" class="text-sm text-red-600">{{ userStore.error }}</p>
      </template>
    </RoleFormModal>

    <ConfirmModal
      :show="rolePendingDeletion !== null"
      title="Delete Role"
      :message="`Delete the role ${rolePendingDeletion?.name || ''}? Users will lose its permissions.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="rolePendingDeletion = null"
    />
  </div>
</template>
