<script setup>
import { ref } from 'vue'
import { useRouter, RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const form = ref({
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: ''
})

const errors = ref({})
const registerError = ref('')

const redirectTarget = () => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  return redirect.startsWith('/') ? redirect : { name: 'home' }
}

const validate = () => {
  errors.value = {}
  
  if (!form.value.firstName.trim()) {
    errors.value.firstName = 'First name is required'
  }
  
  if (!form.value.lastName.trim()) {
    errors.value.lastName = 'Last name is required'
  }
  
  if (!form.value.email.trim()) {
    errors.value.email = 'Email is required'
  } else if (!/\S+@\S+\.\S+/.test(form.value.email.trim())) {
    errors.value.email = 'Please enter a valid email'
  }
  
  if (!form.value.phone.trim()) {
    errors.value.phone = 'Phone number is required'
  } else {
    // Digits with an optional leading +, 7-15 digits in total (separators allowed).
    const digits = form.value.phone.replace(/\D/g, '')
    const hasPlus = form.value.phone.trim().startsWith('+')
    if (digits.length < 7 || digits.length > 15 || (hasPlus && !/^\+[\d\s()-]+$/.test(form.value.phone.trim()))) {
      errors.value.phone = 'Please enter a valid phone number'
    }
  }
  
  if (!form.value.password) {
    errors.value.password = 'Password is required'
  } else if (form.value.password.length < 6) {
    errors.value.password = 'Password must be at least 6 characters'
  }
  
  if (!form.value.confirmPassword) {
    errors.value.confirmPassword = 'Please confirm your password'
  } else if (form.value.password !== form.value.confirmPassword) {
    errors.value.confirmPassword = 'Passwords do not match'
  }
  
  return Object.keys(errors.value).length === 0
}

const handleSubmit = async () => {
  if (!validate()) return
  
  registerError.value = ''
  const result = await authStore.register({
    first_name: form.value.firstName.trim(),
    last_name: form.value.lastName.trim(),
    email: form.value.email.trim(),
    phone: form.value.phone.trim(),
    password: form.value.password,
    confirm_password: form.value.confirmPassword
  })
  
  if (result.success) {
    router.push(redirectTarget())
  } else {
    registerError.value = result.error
  }
}

// A signed-in customer has no business on the register page.
if (authStore.isAuthenticated) {
  router.replace(redirectTarget())
}
</script>

<template>
  <div class="min-h-[calc(100vh-200px)] flex items-center justify-center px-4 py-12">
    <div class="w-full max-w-md">
      <div class="bg-white rounded-xl shadow-sm p-8">
        <div class="text-center mb-8">
          <h1 class="text-2xl font-bold text-gray-900 mb-2">Create Account</h1>
          <p class="text-gray-500">Join us and start shopping</p>
        </div>

        <form @submit.prevent="handleSubmit" class="space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <BaseInput
              v-model="form.firstName"
              label="First Name"
              placeholder="John"
              :error="errors.firstName"
              required
            />

            <BaseInput
              v-model="form.lastName"
              label="Last Name"
              placeholder="Doe"
              :error="errors.lastName"
              required
            />
          </div>

          <BaseInput
            v-model="form.email"
            type="email"
            label="Email"
            placeholder="you@example.com"
            :error="errors.email"
            required
          />

          <BaseInput
            v-model="form.phone"
            type="tel"
            label="Phone"
            placeholder="01XXXXXXXXX"
            :error="errors.phone"
            required
          />

          <BaseInput
            v-model="form.password"
            type="password"
            label="Password"
            placeholder="At least 6 characters"
            :error="errors.password"
            required
          />

          <BaseInput
            v-model="form.confirmPassword"
            type="password"
            label="Confirm Password"
            placeholder="Re-enter your password"
            :error="errors.confirmPassword"
            required
          />

          <p v-if="registerError" class="text-sm text-red-600">{{ registerError }}</p>

          <BaseButton
            type="submit"
            full-width
            size="lg"
            :loading="authStore.isLoading"
          >
            Create Account
          </BaseButton>
        </form>

        <p class="mt-6 text-center text-gray-500">
          Already have an account?
          <RouterLink
            :to="{ name: 'login', query: route.query.redirect ? { redirect: route.query.redirect } : {} }"
            class="text-primary-600 hover:text-primary-700 font-medium"
          >
            Sign in
          </RouterLink>
        </p>
      </div>
    </div>
  </div>
</template>
