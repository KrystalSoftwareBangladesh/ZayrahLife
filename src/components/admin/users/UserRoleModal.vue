<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import type { AdminUserListRow, RoleRecord } from '@/api/types'

/**
 * Role assignment modal (issue #150): shows the user's current roles with
 * confirmed removals, and assigns another role via
 * `POST /api/v1/users/{id}/assign-role/`.
 */

const props = defineProps<{
  show: boolean
  user: AdminUserListRow | null
  roles: RoleRecord[]
  saving: boolean
}>()

const emit = defineEmits<{
  (_e: 'close'): void
  (_e: 'assign', _roleId: number): void
  (_e: 'remove', _roleId: number): void
}>()

const selectedRoleId = ref<number | null>(null)
const rolePendingRemoval = ref<number | null>(null)

watch(
  () => props.show,
  visible => {
    if (visible) {
      selectedRoleId.value = null
      rolePendingRemoval.value = null
    }
  }
)

const assignableRoles = computed(() => {
  const currentIds = new Set((props.user?.groups || []).map(group => group.id))
  return props.roles.filter(role => !currentIds.has(role.id))
})

function requestRemove(roleId: number): void {
  rolePendingRemoval.value = roleId
}

function confirmRemove(): void {
  if (rolePendingRemoval.value == null) return
  emit('remove', rolePendingRemoval.value)
  rolePendingRemoval.value = null
}

function submitAssign(): void {
  if (selectedRoleId.value == null) return
  emit('assign', selectedRoleId.value)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="user ? `Roles for ${user.username}` : 'Roles'"
    @close="emit('close')"
    @submit="submitAssign"
  >
    <div v-if="user" class="space-y-4">
      <div>
        <h4 class="text-sm font-medium text-gray-700 mb-2">Current Roles</h4>
        <div v-if="user.groups.length === 0" class="text-sm text-gray-500">No roles assigned.</div>
        <div v-else class="flex flex-wrap gap-2">
          <span
            v-for="group in user.groups"
            :key="group.id"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 text-sm font-medium"
          >
            {{ group.name }}
            <button
              type="button"
              class="text-primary-400 hover:text-red-500"
              :disabled="saving"
              title="Remove role"
              @click="requestRemove(group.id)"
            >
              ✕
            </button>
          </span>
        </div>
      </div>

      <div class="border-t border-gray-100 pt-4">
        <h4 class="text-sm font-medium text-gray-700 mb-2">Assign Role</h4>
        <select
          v-model="selectedRoleId"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        >
          <option :value="null" disabled>Select a role...</option>
          <option v-for="role in assignableRoles" :key="role.id" :value="role.id">
            {{ role.name }}
          </option>
        </select>
        <p v-if="assignableRoles.length === 0" class="mt-2 text-xs text-gray-500">
          Every role is already assigned to this user.
        </p>
      </div>

      <slot name="error"></slot>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="saving || selectedRoleId == null"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
      >
        {{ saving ? 'Saving...' : 'Assign Role' }}
      </button>
    </template>
  </FormModal>

  <ConfirmModal
    :show="rolePendingRemoval !== null"
    title="Remove Role"
    :message="`Remove the role from ${user?.username || 'this user'}?`"
    confirm-text="Remove"
    variant="danger"
    @confirm="confirmRemove"
    @cancel="rolePendingRemoval = null"
  />
</template>
