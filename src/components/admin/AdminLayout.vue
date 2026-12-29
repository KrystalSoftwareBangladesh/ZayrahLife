<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AdminSidebar from './AdminSidebar.vue'
import AdminHeader from './AdminHeader.vue'

const route = useRoute()
const router = useRouter()

// ── Session-expiry UX (issue #188/#189) ──────────────────────────
// The HTTP client dispatches `auth:logout` when a token refresh fails.
// The shell then remembers where the admin was, and takes them to the
// login page carrying the expiry message (`?reason=expired`, rendered
// by AdminLoginPage) and the way back (`?redirect=`, with the
// sessionStorage key below as fallback). Keep the key in sync with
// AdminLoginPage.vue.
const RETURN_TO_KEY = 'zayrah.admin.returnTo'

function handleSessionExpired(): void {
  if (route.name === 'admin-login') return
  try {
    sessionStorage.setItem(RETURN_TO_KEY, route.fullPath)
  } catch {
    // Storage unavailable; the `redirect` query still carries the target.
  }
  void router.push({
    name: 'admin-login',
    query: { reason: 'expired', redirect: route.fullPath }
  })
}

// ── Unsaved-changes guard (issue #188/#189) ──────────────────────
// Confirms before leaving with unsaved form edits ("confirm-on-leave").
// A tracked scope is any `<form>` (the shared FormModal wraps every big
// create/edit modal in one) or anything marked `data-unsaved-guard`.
// A scope is dirty while it is mounted and carries user edits: saving
// (form submit) clears it, and discarding a modal unmounts its scope,
// which clears it too. Search boxes and filter bars live outside forms,
// so they never trigger the prompt.

const dirtyScopes = new Set<HTMLElement>()

function scopeOf(target: unknown): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null
  return target.closest('form') ?? target.closest('[data-unsaved-guard]')
}

function onFieldInput(event: Event): void {
  const scope = scopeOf(event.target)
  if (scope) dirtyScopes.add(scope)
}

function onFormSubmit(event: Event): void {
  const scope = scopeOf(event.target)
  if (scope) dirtyScopes.delete(scope)
}

function pruneDirtyScopes(): void {
  dirtyScopes.forEach(scope => {
    if (!scope.isConnected) dirtyScopes.delete(scope)
  })
}

function hasUnsavedChanges(): boolean {
  pruneDirtyScopes()
  return dirtyScopes.size > 0
}

function onBeforeUnload(event: Event): void {
  if (!hasUnsavedChanges()) return
  event.preventDefault()
  // Legacy side effect some browsers still require to show the dialog.
  ;(event as unknown as { returnValue: string }).returnValue = ''
}

// Registered while the admin shell is mounted (covers both leaving to a
// storefront page and moving between admin pages); the login page itself
// is never blocked.
const removeNavGuard = router.beforeEach((to, _from, next) => {
  if (to.name === 'admin-login') {
    dirtyScopes.clear()
    next()
    return
  }
  if (hasUnsavedChanges()) {
    const leave = window.confirm('You have unsaved changes. Leave this page and discard them?')
    if (!leave) {
      next(false)
      return
    }
    dirtyScopes.clear()
  }
  next()
})

onMounted(() => {
  window.addEventListener('auth:logout', handleSessionExpired)
  window.addEventListener('beforeunload', onBeforeUnload)
  document.addEventListener('input', onFieldInput)
  document.addEventListener('change', onFieldInput)
  document.addEventListener('submit', onFormSubmit)
})

onBeforeUnmount(() => {
  window.removeEventListener('auth:logout', handleSessionExpired)
  window.removeEventListener('beforeunload', onBeforeUnload)
  document.removeEventListener('input', onFieldInput)
  document.removeEventListener('change', onFieldInput)
  document.removeEventListener('submit', onFormSubmit)
  removeNavGuard()
})
</script>

<template>
  <div class="h-screen bg-gray-100 flex overflow-hidden">
    <AdminSidebar />
    <div class="flex-1 flex flex-col min-w-0 min-h-0">
      <AdminHeader />
      <main class="flex-1 min-h-0 p-6 overflow-auto">
        <router-view />
      </main>
    </div>
  </div>
</template>
