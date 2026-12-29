import { ref, onUnmounted, getCurrentInstance } from 'vue'
import { analyticsApi } from '@/api/analytics'

/**
 * Storefront visitor presence (issue #118): a tiny heartbeat that pings
 * `POST /api/v1/analytics/heartbeat/` with a client-generated session id
 * while a visitor has the storefront open, feeding the admin live-visitor
 * count.
 *
 * Contract
 * --------
 * - The `session_id` is generated once per browser tab (sessionStorage),
 *   1–64 characters, and is never tied to an account.
 * - The first beat fires when `start()` is called, then once a minute
 *   (the backend counts sessions heartbeating within 90 seconds).
 * - Every failure is swallowed: a visitor never sees an error, a console
 *   warning, or any UI change because of presence.
 * - `stop()` (admin routes, unmount) cancels the timer without touching
 *   the session id, so returning visitors keep their identity.
 */

const SESSION_STORAGE_KEY = 'zayrah_visitor_session_id'
/** Under the backend's 90-second presence window. */
export const VISITOR_HEARTBEAT_INTERVAL_MS = 60_000
const SESSION_ID_MAX_LENGTH = 64

function createSessionId(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID().slice(0, SESSION_ID_MAX_LENGTH)
  }
  const random = Math.random().toString(36).slice(2)
  return `v-${Date.now().toString(36)}-${random}`.slice(0, SESSION_ID_MAX_LENGTH)
}

function readStoredSessionId(): string | null {
  try {
    return globalThis.sessionStorage?.getItem(SESSION_STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

function storeSessionId(sessionId: string): void {
  try {
    globalThis.sessionStorage?.setItem(SESSION_STORAGE_KEY, sessionId)
  } catch {
    // Storage unavailable (private mode, sandboxed iframe): the id simply
    // lives in memory for this page view.
  }
}

export function useVisitorPresence() {
  const stored = readStoredSessionId()
  const sessionId = stored ?? createSessionId()
  if (!stored) storeSessionId(sessionId)

  const active = ref(false)
  let timer: ReturnType<typeof setInterval> | null = null

  /** One heartbeat; failures are swallowed on purpose. */
  async function beat(): Promise<void> {
    try {
      await analyticsApi.heartbeat({ session_id: sessionId })
    } catch {
      // Visitor presence must never surface errors to the visitor.
    }
  }

  /** Beats immediately, then every {@link VISITOR_HEARTBEAT_INTERVAL_MS}. */
  function start(): void {
    if (active.value) return
    active.value = true
    void beat()
    timer = setInterval(() => {
      void beat()
    }, VISITOR_HEARTBEAT_INTERVAL_MS)
  }

  function stop(): void {
    active.value = false
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  // Auto-cleanup only inside a component; plain callers use `stop()`.
  if (getCurrentInstance()) onUnmounted(stop)

  return { sessionId, active, start, stop, beat }
}

export default useVisitorPresence
