import { nextTick } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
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

/**
 * Finds a `<button>` by its exact rendered label. Throws when missing or
 * ambiguous so a renamed control fails loudly instead of silently passing.
 */
export function getButton(wrapper: VueWrapper, label: string) {
  const matches = wrapper
    .findAll('button')
    .filter(button => button.text().trim() === label)
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one button labelled "${label}", found ${matches.length}`)
  }
  return matches[0]!
}
