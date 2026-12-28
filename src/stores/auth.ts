import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api/auth'
import type {
  ApiError,
  PasswordResetConfirmPayload,
  RegisterRequest,
  UpdateSelfProfileRequest,
  UserProfile
} from '@/api/types'
import { formatApiError } from '@/utils/apiErrors'

export interface StorefrontUser {
  id: number
  name: string
  email: string | null
  username: string
  firstName: string | null
  middleName: string | null
  lastName: string | null
}

/** Result of an auth store action; `status` is the backend HTTP status on failure. */
export interface AuthActionResult {
  success: boolean
  error?: string
  status?: number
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
      const message = formatApiError(err, 'Invalid credentials')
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
      const message = formatApiError(err, 'Registration failed')
      error.value = message
      return { success: false, error: message }
    } finally {
      isLoading.value = false
    }
  }

  /** Starts the forgot-password flow: sends the reset mail to `email`. */
  async function requestPasswordReset(email: string): Promise<AuthActionResult> {
    isLoading.value = true
    error.value = null

    try {
      await authApi.requestPasswordReset({ email })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to send the reset email')
      error.value = message
      return { success: false, error: message, status: (err as ApiError)?.status }
    } finally {
      isLoading.value = false
    }
  }

  /** Completes the forgot-password flow with the uid/token from the emailed link. */
  async function confirmPasswordReset(payload: PasswordResetConfirmPayload): Promise<AuthActionResult> {
    isLoading.value = true
    error.value = null

    try {
      await authApi.confirmPasswordReset(payload)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to reset your password')
      error.value = message
      return { success: false, error: message, status: (err as ApiError)?.status }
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
      const message = formatApiError(err, 'Failed to update profile')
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
    requestPasswordReset,
    confirmPasswordReset,
    logout,
    updateProfile,
    restoreSession
  }
})
