import { nextTick } from 'vue'
import type { ApiError } from '@/api/types'

/**
 * Drains the pending microtask chains (store watchers, queued cart syncs) and
 * the Vue scheduler deterministically. Every mocked API promise is already
 * resolved at this point, so a few task hops fully settle the store logic.
 */
export async function flushAll(rounds = 3): Promise<void> {
  for (let round = 0; round < rounds; round += 1) {
    await nextTick()
    await new Promise<void>(resolve => setTimeout(resolve, 0))
  }
}

export interface Deferred<T> {
  promise: Promise<T>
  resolve: (_value: T) => void
  reject: (_reason: unknown) => void
}

/** A promise the test resolves/rejects by hand, for ordering assertions. */
export function deferred<T>(): Deferred<T> {
  let resolve!: (_value: T) => void
  let reject!: (_reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** Builds the error shape the HTTP client throws (`ApiError`). */
export function apiError(message: string, data?: unknown, status = 400): ApiError {
  return { message, status, data }
}
