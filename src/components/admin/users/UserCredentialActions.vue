<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { AdminUserListRow } from '@/api/types'
import { useUserStore } from '@/stores/admin/userStore'

/**
 * Staff credential actions (issue #150): change-password / change-username /
 * change-email for another user. Each one opens a form and confirms before
 * `POST /api/v1/users/{id}/…` is sent.
 */

const props = defineProps<{
  user: AdminUserListRow
}>()

const userStore = useUserStore()

const activeModal = ref<'password' | 'username' | 'email' | null>(null)
const pendingConfirm = ref(false)
const form = reactive({
  password: '',
  confirm_password: '',
  username: '',
  email: ''
})
const validationError = ref('')

watch(activeModal, modal => {
  if (modal === null) return
  validationError.value = ''
  form.password = ''
  form.confirm_password = ''
  form.username = props.user.username
  form.email = props.user.email || ''
})

function submitForm(): void {
  if (activeModal.value === 'password') {
    if (!form.password || form.password !== form.confirm_password) {
      validationError.value = form.password ? 'The passwords do not match.' : 'Enter a password first.'
      return
    }
  }
  if (activeModal.value === 'username' && !form.username.trim()) {
    validationError.value = 'Enter a username first.'
    return
  }
  validationError.value = ''
  pendingConfirm.value = true
}

async function confirmAction(): Promise<void> {
  pendingConfirm.value = false
  const modal = activeModal.value
  if (!modal) return

  let changed = false
  if (modal === 'password') {
    changed = await userStore.changeUserPassword(props.user.id, {
      password: form.password,
      confirm_password: form.confirm_password
    })
  } else if (modal === 'username') {
    changed = await userStore.changeUserUsername(props.user.id, { username: form.username.trim() })
  } else {
    changed = await userStore.changeUserEmail(props.user.id, { email: form.email.trim() || null })
  }

  if (changed) activeModal.value = null
}

function confirmMessage(): string {
  switch (activeModal.value) {
    case 'password':
      return `Reset ${props.user.username}'s password? They will need the new password to sign in.`
    case 'username':
      return `Change ${props.user.username}'s login name to "${form.username.trim()}"?`
    default:
      return form.email.trim()
        ? `Change ${props.user.username}'s e-mail to "${form.email.trim()}"?`
        : `Clear ${props.user.username}'s e-mail address?`
  }
}

function confirmTitle(): string {
  switch (activeModal.value) {
    case 'password':
      return 'Reset Password'
    case 'username':
      return 'Change Username'
    default:
      return 'Change Email'
  }
}
</script>

<template>
  <div class="flex gap-2">
    <button
      class="flex-1 px-2 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
      @click="activeModal = 'password'"
    >
      Password
    </button>
    <button
      class="flex-1 px-2 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
      @click="activeModal = 'username'"
    >
      Username
    </button>
    <button
      class="flex-1 px-2 py-1.5 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
      @click="activeModal = 'email'"
    >
      Email
    </button>
  </div>

  <FormModal
    :show="activeModal !== null"
    :title="activeModal ? confirmTitle() : 'Update'"
    @close="activeModal = null"
    @submit="submitForm"
  >
    <div class="space-y-4">
      <template v-if="activeModal === 'password'">
        <FormInput v-model="form.password" label="New Password" type="password" placeholder="New password" />
        <FormInput v-model="form.confirm_password" label="Confirm Password" type="password" placeholder="Repeat password" />
      </template>
      <FormInput v-else-if="activeModal === 'username'" v-model="form.username" label="New Username" placeholder="username" />
      <FormInput v-else v-model="form.email" label="New Email" type="email" placeholder="user@example.com (blank clears)" />

      <p v-if="validationError" class="text-sm text-red-600">{{ validationError }}</p>
      <p v-if="userStore.error" class="text-sm text-red-600">{{ userStore.error }}</p>
    </div>

    <template #actions>
      <button
        type="submit"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
      >
        Continue
      </button>
    </template>
  </FormModal>

  <ConfirmModal
    :show="pendingConfirm"
    :title="confirmTitle()"
    :message="confirmMessage()"
    confirm-text="Confirm"
    variant="warning"
    @confirm="confirmAction"
    @cancel="pendingConfirm = false"
  />
</template>
