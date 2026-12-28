import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api/auth'
import type {
  ApiError,
  RegisterRequest,
  UpdateSelfProfileRequest,
  UserProfile
} from '@/api/types'

export interface StorefrontUser {
  id: number
  name: string
  email: string | null
  username: string
  firstName: string | null
  middleName: string | null
  lastName: string | null
}

function toUser(profile: UserProfile): StorefrontUser {
  const firstName = profile.first_name || null
  const lastName = profile.last_name || null
  const name = profile.full_name?.trim()
    || [firstName, profile.middle_name, lastName].filter(Boolean).join(' ').trim()
    || profile.username
    || profile.email
    || 'Customer'

  return {
    id: profile.id,
    name,
    email: profile.email ?? null,
    username: profile.username,
    firstName,
    middleName: profile.middle_name || null,
    lastName
  }
}

function formatAuthError(err: unknown, fallback: string): string {
  const apiError = err as ApiError
  const data = apiError?.data as Record<string, unknown> | undefined
  const detail = data?.detail ?? data?.message

  if (typeof detail === 'string' && detail.trim()) return detail

  // Field-level validation errors: { errors: { field: [msg] } } or { field: [msg] }
  const source = (data?.errors ?? data) as Record<string, unknown> | undefined
  if (source && typeof source === 'object') {
    for (const value of Object.values(source)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
      if (typeof value === 'string' && value.trim()) return value
    }
  }

  return apiError?.message || fallback
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<StorefrontUser | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const initialized = ref(false)

  const isAuthenticated = computed(() => !!user.value)

  async function fetchProfile(): Promise<void> {
    const profile = await authApi.getProfile()
    user.value = toUser(profile)
  }

  async function login(credential: string, password: string): Promise<{ success: boolean; error?: string }> {
    isLoading.value = true
    error.value = null

    try {
      await authApi.login({ credential, password })
      await fetchProfile()
      return { success: true }
    } catch (err) {
      const message = formatAuthError(err, 'Invalid credentials')
      error.value = message
      return { success: false, error: message }
    } finally {
      isLoading.value = false
    }
  }

  async function register(payload: RegisterRequest): Promise<{ success: boolean; error?: string }> {
    isLoading.value = true
    error.value = null

    try {
      await authApi.register(payload)
      // Registering starts a session; load the canonical profile.
      await fetchProfile()
      return { success: true }
    } catch (err) {
      const message = formatAuthError(err, 'Registration failed')
      error.value = message
      return { success: false, error: message }
    } finally {
      isLoading.value = false
    }
  }

  async function logout(): Promise<void> {
    isLoading.value = true
    try {
      await authApi.logout()
    } catch {
      // Logout failure is non-critical; tokens are cleared regardless.
    } finally {
      user.value = null
      isLoading.value = false
    }
  }

  async function updateProfile(payload: UpdateSelfProfileRequest): Promise<{ success: boolean; error?: string }> {
    isLoading.value = true
    error.value = null

    try {
      const profile = await authApi.updateProfile(payload)
      user.value = toUser(profile)
      return { success: true }
    } catch (err) {
      const message = formatAuthError(err, 'Failed to update profile')
      error.value = message
      return { success: false, error: message }
    } finally {
      isLoading.value = false
    }
  }

  /** Restores the session on app start: resolves the profile when a token exists. */
  async function restoreSession(): Promise<void> {
    if (initialized.value) return
    initialized.value = true

    if (!localStorage.getItem('accessToken')) {
      user.value = null
      return
    }

    try {
      await fetchProfile()
    } catch {
      user.value = null
    }
  }

  function handleAuthLogout(): void {
    // Dispatched by the HTTP client when the refresh token expires.
    user.value = null
    error.value = 'Session expired. Please sign in again.'
    initialized.value = true
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('auth:logout', handleAuthLogout)
  }

  return {
    user,
    isLoading,
    error,
    isAuthenticated,
    login,
    register,
    logout,
    updateProfile,
    restoreSession
  }
})
