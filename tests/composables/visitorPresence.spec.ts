import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyticsApi } from '@/api/analytics'
import { useVisitorPresence, VISITOR_HEARTBEAT_INTERVAL_MS } from '@/composables/useVisitorPresence'

vi.mock('@/api/analytics', () => ({
  analyticsApi: {
    heartbeat: vi.fn().mockResolvedValue(undefined),
    liveVisitors: vi.fn(),
    traffic: vi.fn()
  }
}))

describe('useVisitorPresence', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    globalThis.sessionStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('beats immediately on start and once per interval', async () => {
    const presence = useVisitorPresence()
    presence.start()

    await Promise.resolve()
    expect(analyticsApi.heartbeat).toHaveBeenCalledTimes(1)
    expect(analyticsApi.heartbeat).toHaveBeenCalledWith({
      session_id: expect.stringMatching(/^.{1,64}$/)
    })

    vi.advanceTimersByTime(VISITOR_HEARTBEAT_INTERVAL_MS * 2)
    await Promise.resolve()
    expect(analyticsApi.heartbeat).toHaveBeenCalledTimes(3)

    presence.stop()
  })

  it('swallows every heartbeat failure silently', async () => {
    vi.mocked(analyticsApi.heartbeat).mockRejectedValue(new Error('network down'))

    const presence = useVisitorPresence()
    await expect(presence.beat()).resolves.toBeUndefined()

    presence.start()
    await Promise.resolve()
    expect(presence.active.value).toBe(true)

    presence.stop()
  })

  it('keeps one session id per tab and stops cleanly', async () => {
    const first = useVisitorPresence()
    first.start()
    await Promise.resolve()
    first.stop()

    const second = useVisitorPresence()
    expect(second.sessionId).toBe(first.sessionId)

    vi.advanceTimersByTime(VISITOR_HEARTBEAT_INTERVAL_MS * 3)
    await Promise.resolve()
    expect(analyticsApi.heartbeat).toHaveBeenCalledTimes(1)
  })
})
