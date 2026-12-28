<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { UpdateSelfProfileRequest } from '@/api/types'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'

const router = useRouter()
const authStore = useAuthStore()

const isLoggedIn = computed(() => authStore.isAuthenticated)
const user = computed(() => authStore.user)

const isEditing = ref(false)
const isSaving = ref(false)
const saveError = ref('')

const profileForm = ref({
  firstName: '',
  middleName: '',
  lastName: '',
  email: ''
})

const initForm = () => {
  profileForm.value = {
    firstName: user.value?.firstName || '',
    middleName: user.value?.middleName || '',
    lastName: user.value?.lastName || '',
    email: user.value?.email || ''
  }
}

watch(user, initForm, { immediate: true })

const startEditing = () => {
  initForm()
  saveError.value = ''
  isEditing.value = true
}

const cancelEditing = () => {
  isEditing.value = false
  saveError.value = ''
}

const saveProfile = async () => {
  saveError.value = ''
  isSaving.value = true

  const payload: UpdateSelfProfileRequest = {
    first_name: profileForm.value.firstName.trim() || null,
    middle_name: profileForm.value.middleName.trim() || null,
    last_name: profileForm.value.lastName.trim() || null
  }

  // The backend accepts an email only while the account has none.
  if (!user.value?.email && profileForm.value.email.trim()) {
    payload.email = profileForm.value.email.trim()
  }

  const result = await authStore.updateProfile(payload)
  isSaving.value = false

  if (result.success) {
    isEditing.value = false
  } else {
    saveError.value = result.error || 'Failed to update profile'
  }
}

const logout = async () => {
  await authStore.logout()
  router.push({ name: 'home' })
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <h1 class="text-3xl font-bold text-gray-900 mb-8">My Profile</h1>

    <div v-if="!isLoggedIn" class="text-center py-16 bg-white rounded-xl shadow-sm">
      <svg class="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
      <h2 class="text-xl font-semibold text-gray-900 mb-2">Please sign in</h2>
      <p class="text-gray-500 mb-6">Sign in to view and manage your profile</p>
      <RouterLink :to="{ name: 'login', query: { redirect: '/profile' } }">
        <BaseButton>Sign In</BaseButton>
      </RouterLink>
    </div>

    <div v-else class="space-y-6">
      <div class="bg-white rounded-xl shadow-sm overflow-hidden">
        <div class="p-6 bg-gradient-to-r from-primary-700 to-primary-800">
          <div class="flex items-center gap-4">
            <div class="w-20 h-20 rounded-full bg-gold-500 flex items-center justify-center text-primary-900 text-3xl font-bold">
              {{ user?.name?.charAt(0)?.toUpperCase() || 'U' }}
            </div>
            <div class="text-white">
              <h2 class="text-2xl font-bold">{{ user?.name }}</h2>
              <p class="text-primary-200">{{ user?.email || 'No email on file' }}</p>
              <p class="text-sm text-primary-300 mt-1">Username: {{ user?.username }}</p>
            </div>
          </div>
        </div>

        <div class="p-6">
          <div class="flex items-center justify-between mb-6">
            <h3 class="text-lg font-semibold text-gray-900">Profile Information</h3>
            <BaseButton v-if="!isEditing" variant="outline" size="sm" @click="startEditing">
              Edit Profile
            </BaseButton>
          </div>

          <form v-if="isEditing" @submit.prevent="saveProfile" class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <BaseInput
                v-model="profileForm.firstName"
                label="First Name"
                placeholder="Your first name"
                required
              />
              <BaseInput
                v-model="profileForm.middleName"
                label="Middle Name"
                placeholder="Your middle name"
              />
              <BaseInput
                v-model="profileForm.lastName"
                label="Last Name"
                placeholder="Your last name"
                required
              />
              <BaseInput
                v-model="profileForm.email"
                label="Email"
                type="email"
                placeholder="your@email.com"
                :disabled="!!user?.email"
              />
            </div>
            <p v-if="user?.email" class="text-sm text-gray-500">
              Email is set and cannot be changed here.
            </p>
            <p v-if="saveError" class="text-sm text-red-600">{{ saveError }}</p>
            <div class="flex gap-3 pt-4">
              <BaseButton type="submit" :loading="isSaving">Save Changes</BaseButton>
              <BaseButton type="button" variant="ghost" @click="cancelEditing">Cancel</BaseButton>
            </div>
          </form>

          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p class="text-sm text-gray-500">Full Name</p>
              <p class="font-medium text-gray-900">{{ user?.name || '-' }}</p>
            </div>
            <div>
              <p class="text-sm text-gray-500">Email</p>
              <p class="font-medium text-gray-900">{{ user?.email || '-' }}</p>
            </div>
            <div>
              <p class="text-sm text-gray-500">Username</p>
              <p class="font-medium text-gray-900">{{ user?.username || '-' }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <h3 class="text-lg font-semibold text-gray-900 mb-4">Quick Links</h3>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <RouterLink
            to="/orders"
            class="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
          >
            <svg class="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002 2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <span class="font-medium text-gray-900">My Orders</span>
          </RouterLink>
          <RouterLink
            to="/cart"
            class="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
          >
            <svg class="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <span class="font-medium text-gray-900">Shopping Cart</span>
          </RouterLink>
          <RouterLink
            to="/products"
            class="flex items-center gap-3 p-4 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
          >
            <svg class="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span class="font-medium text-gray-900">Browse Products</span>
          </RouterLink>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6">
        <h3 class="text-lg font-semibold text-gray-900 mb-4">Account Actions</h3>
        <BaseButton variant="danger" @click="logout">
          Sign Out
        </BaseButton>
      </div>
    </div>
  </div>
</template>
