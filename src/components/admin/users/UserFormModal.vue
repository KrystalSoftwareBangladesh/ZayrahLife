<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type {
  AdminUserCreateRequest,
  AdminUserListRow,
  AdminUserUpdateRequest
} from '@/api/types'

/**
 * Create / edit user form (issue #150). The password + confirmation are
 * only collected on create; the update payload always carries `username`
 * because the backend requires it even on PATCH.
 */

const props = defineProps<{
  show: boolean
  user: AdminUserListRow | null
  saving: boolean
}>()

const emit = defineEmits<{
  (_e: 'close'): void
  (_e: 'submit', _payload: AdminUserCreateRequest | AdminUserUpdateRequest): void
}>()

const form = reactive({
  username: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  phone: '',
  password: '',
  confirm_password: ''
})
const validationError = ref('')

watch(
  () => props.show,
  visible => {
    if (!visible) return
    validationError.value = ''
    form.username = props.user?.username || ''
    form.first_name = props.user?.full_name?.split(' ')[0] || ''
    form.middle_name = ''
    form.last_name = ''
    form.email = props.user?.email || ''
    form.phone = props.user?.phone || ''
    form.password = ''
    form.confirm_password = ''
  }
)

function submit(): void {
  if (!form.username.trim()) {
    validationError.value = 'Username is required.'
    return
  }

  if (props.user) {
    emit('submit', {
      username: form.username.trim(),
      first_name: form.first_name.trim() || null,
      middle_name: form.middle_name.trim() || null,
      last_name: form.last_name.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null
    })
    return
  }

  if (!form.password) {
    validationError.value = 'Password is required.'
    return
  }
  if (form.password !== form.confirm_password) {
    validationError.value = 'The passwords do not match.'
    return
  }

  emit('submit', {
    username: form.username.trim(),
    password: form.password,
    confirm_password: form.confirm_password,
    first_name: form.first_name.trim() || null,
    middle_name: form.middle_name.trim() || null,
    last_name: form.last_name.trim() || null,
    email: form.email.trim() || null,
    phone: form.phone.trim() || null
  })
}
</script>

<template>
  <FormModal
    :show="show"
    :title="user ? `Edit ${user.username}` : 'Create User'"
    @close="emit('close')"
    @submit="submit"
  >
    <div class="space-y-4">
      <FormInput v-model="form.username" label="Username" placeholder="username" required />
      <div class="grid grid-cols-3 gap-3">
        <FormInput v-model="form.first_name" label="First Name" placeholder="First" />
        <FormInput v-model="form.middle_name" label="Middle" placeholder="Middle" />
        <FormInput v-model="form.last_name" label="Last" placeholder="Last" />
      </div>
      <FormInput v-model="form.email" label="Email" type="email" placeholder="user@example.com" />
      <FormInput v-model="form.phone" label="Phone" placeholder="+8801712345678" />

      <template v-if="!user">
        <FormInput v-model="form.password" label="Password" type="password" placeholder="Password" />
        <FormInput v-model="form.confirm_password" label="Confirm Password" type="password" placeholder="Repeat password" />
      </template>

      <p v-if="validationError" class="text-sm text-red-600">{{ validationError }}</p>
      <slot name="error"></slot>
    </div>

    <template #actions>
      <button
        type="submit"
        :disabled="saving"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
      >
        {{ saving ? 'Saving...' : (user ? 'Save Changes' : 'Create User') }}
      </button>
    </template>
  </FormModal>
</template>
