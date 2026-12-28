import type { ApiError } from '@/api/types'

/**
 * Extracts a user-facing message from an API error: the backend `detail` /
 * `message`, or the first field-level validation message
 * (`{ errors: { field: [msg] } }` or `{ field: [msg] }`).
 */
export function formatApiError(err: unknown, fallback: string): string {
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
