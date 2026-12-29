<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import UserFormModal from '@/components/admin/users/UserFormModal.vue'
import UserRoleModal from '@/components/admin/users/UserRoleModal.vue'
import UserCredentialActions from '@/components/admin/users/UserCredentialActions.vue'
import type {
  AdminUserCreateRequest,
  AdminUserListRow,
  AdminUserUpdateRequest
} from '@/api/types'
import { USER_ADMIN_PERMISSIONS, useUserStore } from '@/stores/admin/userStore'
import { useAdminPermissions } from '@/composables/useAdminPermissions'
import ErrorState from '@/components/common/ErrorState.vue'
import EmptyState from '@/components/common/EmptyState.vue'

/**
 * Users admin (issue #150): `GET/POST/PATCH/DELETE /api/v1/users/` with
 * search, role and duplicate filters, role assignment and the confirmed
 * staff credential actions.
 */

const userStore = useUserStore()
const { can } = useAdminPermissions()

const searchQuery = ref('')
const roleFilter = ref<number | null>(null)
const duplicateEmailOnly = ref(false)
const duplicatePhoneOnly = ref(false)

const editingUser = ref<AdminUserListRow | null>(null)
const showUserForm = ref(false)
const roleUser = ref<AdminUserListRow | null>(null)
const showRoleModal = ref(false)
const credentialUser = ref<AdminUserListRow | null>(null)
const userPendingDeletion = ref<AdminUserListRow | null>(null)

const canAddUser = computed(() => can(USER_ADMIN_PERMISSIONS.addUser))
const canChangeUser = computed(() => can(USER_ADMIN_PERMISSIONS.changeUser))
const canDeleteUser = computed(() => can(USER_ADMIN_PERMISSIONS.deleteUser))

function roleOptions() {
  return [{ value: null, label: 'All Roles' }, ...userStore.roles.map(role => ({ value: role.id, label: role.name }))]
}

function openCreate(): void {
  editingUser.value = null
  showUserForm.value = true
}

function openEdit(user: AdminUserListRow): void {
  editingUser.value = user
  showUserForm.value = true
}

function openRoles(user: AdminUserListRow): void {
  roleUser.value = user
  showRoleModal.value = true
}

async function submitUser(payload: AdminUserCreateRequest | AdminUserUpdateRequest): Promise<void> {
  const succeeded = editingUser.value
    ? await userStore.updateUser(editingUser.value.id, payload as AdminUserUpdateRequest)
    : (await userStore.createUser(payload as AdminUserCreateRequest)) !== null
  if (succeeded) showUserForm.value = false
}

async function applyFilters(): Promise<void> {
  await userStore.applyFilters({
    search: searchQuery.value.trim() || undefined,
    role: roleFilter.value ?? undefined,
    duplicate_email: duplicateEmailOnly.value || undefined,
    duplicate_phone: duplicatePhoneOnly.value || undefined
  })
}

watch([searchQuery, roleFilter, duplicateEmailOnly, duplicatePhoneOnly], () => {
  void applyFilters()
})

async function assignRole(roleId: number): Promise<void> {
  if (!roleUser.value) return
  const succeeded = await userStore.assignUserRole(roleUser.value.id, roleId)
  if (succeeded) roleUser.value = userStore.users.find(user => user.id === roleUser.value?.id) || roleUser.value
}

async function removeRole(roleId: number): Promise<void> {
  if (!roleUser.value) return
  const succeeded = await userStore.removeUserRole(roleUser.value.id, roleId)
  if (succeeded) roleUser.value = userStore.users.find(user => user.id === roleUser.value?.id) || roleUser.value
}

async function confirmDelete(): Promise<void> {
  const user = userPendingDeletion.value
  userPendingDeletion.value = null
  if (!user) return
  await userStore.deleteUser(user.id)
}

onMounted(() => {
  void userStore.fetchUsers()
  void userStore.fetchRoles()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Users & Staff</h1>
        <p class="text-gray-500 text-sm">Manage user accounts, roles and credentials</p>
      </div>
      <button
        v-if="canAddUser"
        class="px-4 py-2 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700"
        @click="openCreate"
      >
        + Create User
      </button>
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex-1 min-w-64">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search users..."
            class="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>
        <div class="w-48">
          <select
            v-model="roleFilter"
            class="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option v-for="option in roleOptions()" :key="String(option.value)" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input v-model="duplicateEmailOnly" type="checkbox" class="rounded border-gray-300 text-primary-600" />
          Duplicate e-mails
        </label>
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input v-model="duplicatePhoneOnly" type="checkbox" class="rounded border-gray-300 text-primary-600" />
          Duplicate phones
        </label>
        <div class="text-sm text-gray-500">{{ userStore.pagination.count }} users</div>
      </div>
    </div>

    <div class="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div v-if="userStore.loading && userStore.users.length === 0" class="p-12 text-center text-gray-500">
        Loading users...
      </div>
      <ErrorState
        v-else-if="userStore.error && userStore.users.length === 0"
        :message="userStore.error"
        @retry="userStore.fetchUsers()"
      />
      <EmptyState
        v-else-if="userStore.users.length === 0"
        title="No users match the current filters."
      />
      <table v-else class="w-full">
        <thead class="bg-gray-50 border-b border-gray-200">
          <tr>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
            <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Roles</th>
            <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="user in userStore.users" :key="user.id" class="hover:bg-gray-50">
            <td class="px-4 py-3">
              <div class="font-medium text-gray-900">{{ user.full_name || user.username }}</div>
              <div class="text-xs text-gray-500">@{{ user.username }}</div>
            </td>
            <td class="px-4 py-3 text-sm text-gray-700">{{ user.email || '-' }}</td>
            <td class="px-4 py-3 text-sm text-gray-700">
              <span v-if="user.phone">{{ user.phone }}</span>
              <span v-else>-</span>
              <span
                v-if="user.phone && user.phone_verified"
                class="ml-1 px-1.5 py-0.5 text-[10px] font-medium rounded bg-green-100 text-green-800"
              >
                verified
              </span>
            </td>
            <td class="px-4 py-3">
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="group in user.groups"
                  :key="group.id"
                  class="px-2 py-0.5 text-xs font-medium rounded-full bg-primary-50 text-primary-700"
                >
                  {{ group.name }}
                </span>
                <span v-if="user.groups.length === 0" class="text-xs text-gray-400">No roles</span>
              </div>
            </td>
            <td class="px-4 py-3">
              <div class="flex justify-end gap-2">
                <button
                  v-if="canChangeUser"
                  class="px-2.5 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  @click="openEdit(user)"
                >
                  Edit
                </button>
                <button
                  v-if="canChangeUser"
                  class="px-2.5 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  @click="openRoles(user)"
                >
                  Roles
                </button>
                <button
                  v-if="canChangeUser"
                  class="px-2.5 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  @click="credentialUser = user"
                >
                  Credentials
                </button>
                <button
                  v-if="canDeleteUser"
                  class="px-2.5 py-1.5 text-xs font-medium rounded-md border border-red-200 text-red-700 hover:bg-red-50"
                  @click="userPendingDeletion = user"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="userStore.pagination.count > userStore.users.length" class="px-4 py-3 border-t border-gray-200 flex justify-between items-center">
        <button
          class="px-3 py-1.5 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
          :disabled="!userStore.pagination.hasPrevious || userStore.loading"
          @click="userStore.fetchUsers({ page: userStore.pagination.page - 1 })"
        >
          Previous
        </button>
        <span class="text-sm text-gray-500">Page {{ userStore.pagination.page }}</span>
        <button
          class="px-3 py-1.5 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
          :disabled="!userStore.pagination.hasNext || userStore.loading"
          @click="userStore.fetchUsers({ page: userStore.pagination.page + 1 })"
        >
          Next
        </button>
      </div>
    </div>

    <UserFormModal
      :show="showUserForm"
      :user="editingUser"
      :saving="userStore.loading"
      @close="showUserForm = false"
      @submit="submitUser"
    >
      <template #error>
        <p v-if="userStore.error" class="text-sm text-red-600">{{ userStore.error }}</p>
      </template>
    </UserFormModal>

    <UserRoleModal
      :show="showRoleModal"
      :user="roleUser"
      :roles="userStore.roles"
      :saving="userStore.loading"
      @close="showRoleModal = false"
      @assign="assignRole"
      @remove="removeRole"
    >
      <template #error>
        <p v-if="userStore.error" class="text-sm text-red-600">{{ userStore.error }}</p>
      </template>
    </UserRoleModal>

    <!-- Credential actions dialog (confirmed staff actions). -->
    <Teleport to="body">
      <div v-if="credentialUser" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/50" @click="credentialUser = null"></div>
        <div class="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
          <h3 class="text-lg font-semibold text-gray-900 mb-1">Credentials — {{ credentialUser.username }}</h3>
          <p class="text-sm text-gray-500 mb-4">Every change asks for confirmation before it is sent.</p>
          <UserCredentialActions :user="credentialUser" />
          <div class="flex justify-end mt-4">
            <button
              class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
              @click="credentialUser = null"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <ConfirmModal
      :show="userPendingDeletion !== null"
      title="Delete User"
      :message="`Delete ${userPendingDeletion?.username || 'this user'}? This cannot be undone.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="userPendingDeletion = null"
    />
  </div>
</template>
