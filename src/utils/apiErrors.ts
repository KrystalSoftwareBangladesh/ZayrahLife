import type { ApiError } from '@/api/types'

/** The user-facing message for requests that failed because the client is offline. */
export const OFFLINE_ERROR_MESSAGE = 'You are offline. Check your connection and try again.'

/** Structural guard for untrusted JSON payloads (`response.json()` results). */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Structural guard for the HTTP client's thrown error shape
 * (`{ message, status, data }`); plain `Error`s qualify through `message`.
 */
export function isApiError(err: unknown): err is ApiError {
  return isRecord(err) && 'message' in err
}

/**
 * A request that never reached the server: the fetch failed outright, or the
 * browser knows it is disconnected and the error carries no backend payload.
 */
function isOfflineFailure(err: unknown): boolean {
  const data = (err as ApiError | null)?.data
  const message = err instanceof Error
    ? err.message
    : typeof err === 'string' ? err : ''
  if (/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(message)) {
    return true
  }
  return data == null && typeof navigator !== 'undefined' && navigator.onLine === false
}

/**
 * Extracts a user-facing message from an API error: the backend `detail` /
 * `message`, or the first field-level validation message
 * (`{ errors: { field: [msg] } }` or `{ field: [msg] }`).
 */
export function formatApiError(err: unknown, fallback: string): string {
  if (isOfflineFailure(err)) return OFFLINE_ERROR_MESSAGE

  const apiError = err as ApiError
  const data = apiError?.data as Record<string, unknown> | undefined
  const detail = data?.detail ?? data?.message

  if (typeof detail === 'string' && detail.trim()) return detail

  const source = (data?.errors ?? data) as Record<string, unknown> | undefined
  if (source && typeof source === 'object') {
    for (const value of Object.values(source)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
      if (typeof value === 'string' && value.trim()) return value
    }
  }

  return apiError?.message || fallback
}
