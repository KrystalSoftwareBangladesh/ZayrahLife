<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { PermissionEntry, RoleCreateUpdateRequest, RoleRecord } from '@/api/types'

/**
 * Role create/edit form (issue #150): name plus the permission set
 * (`permission_ids`, write-only on the API). Omitting changes to the
 * permission set is not possible from here — submitting always sends the
 * full checked set, matching the backend semantics.
 */

const props = defineProps<{
  show: boolean
  role: RoleRecord | null
  permissions: PermissionEntry[]
  saving: boolean
}>()

const emit = defineEmits<{
  (_e: 'close'): void
  (_e: 'submit', _payload: RoleCreateUpdateRequest): void
}>()

const form = reactive({
  name: '',
  permissionIds: [] as number[]
})
const permissionSearch = ref('')
const validationError = ref('')

watch(
  () => props.show,
  visible => {
    if (!visible) return
    validationError.value = ''
    permissionSearch.value = ''
    form.name = props.role?.name || ''
    form.permissionIds = (props.role?.permissions || []).map(permission => permission.id)
  }
)

const filteredPermissions = computed(() => {
  const query = permissionSearch.value.trim().toLowerCase()
  if (!query) return props.permissions
  return props.permissions.filter(permission =>
    permission.codename.toLowerCase().includes(query) ||
    permission.name.toLowerCase().includes(query)
  )
})

function togglePermission(id: number): void {
  form.permissionIds = form.permissionIds.includes(id)
    ? form.permissionIds.filter(permissionId => permissionId !== id)
    : [...form.permissionIds, id]
}

function submit(): void {
  if (!form.name.trim()) {
    validationError.value = 'Role name is required.'
    return
  }
  emit('submit', {
    name: form.name.trim(),
    permission_ids: [...form.permissionIds]
  })
}
</script>

<template>
  <FormModal
    :show="show"
    :title="role ? `Edit ${role.name}` : 'Create Role'"
    size="lg"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <FormInput v-model="form.name" label="Role Name" placeholder="e.g. Store Manager" required />

      <div>
        <div class="flex items-center justify-between mb-2">
          <label class="block text-sm font-medium text-gray-700">Permissions</label>
          <span class="text-xs text-gray-500">{{ form.permissionIds.length }} selected</span>
        </div>
        <input
          v-model="permissionSearch"
          type="text"
          placeholder="Search permissions..."
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 mb-2"
        />
        <div class="max-h-64 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
          <label
            v-for="permission in filteredPermissions"
            :key="permission.id"
            class="flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 cursor-pointer"
          >
            <input
              type="checkbox"
              :checked="form.permissionIds.includes(permission.id)"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              @change="togglePermission(permission.id)"
            />
            <span class="text-gray-900">{{ permission.name }}</span>
            <span class="text-xs text-gray-400 font-mono ml-auto">{{ permission.codename }}</span>
          </label>
          <p v-if="filteredPermissions.length === 0" class="px-3 py-2 text-sm text-gray-500">
            No permissions match.
          </p>
        </div>
      </div>

      <p v-if="validationError" class="text-sm text-red-600">{{ validationError }}</p>
      <slot name="error"></slot>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="saving"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
      >
        {{ saving ? 'Saving...' : (role ? 'Save Changes' : 'Create Role') }}
      </button>
    </template>
  </FormModal>
</template>
