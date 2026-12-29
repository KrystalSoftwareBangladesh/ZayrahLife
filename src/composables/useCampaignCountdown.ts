import { computed, onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'

/**
 * The campaign countdown (issue #188), extracted so the campaign landing
 * and the footer's live-campaigns strip share one implementation.
 *
 * The countdown is anchored to the backend clock, never to a phase computed
 * here: the campaign landing's detail payload carries `server_time`, which
 * becomes the anchor. Strip rows carry no server clock, so they anchor to
 * the moment the row is set (an estimate — the phase itself still only ever
 * comes from the backend).
 */
export interface CampaignClock {
  /** ISO end time; `null` means the campaign runs until further notice. */
  endsAt: string | null
  /** The backend clock when the data was rendered; falls back to load time. */
  serverTime?: string | null
}

export interface CampaignCountdownOptions {
  /** Fired once when the window closes while this countdown is running. */
  onElapsed?: () => void
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function useCampaignCountdown(
  target: MaybeRefOrGetter<CampaignClock | null>,
  options: CampaignCountdownOptions = {}
) {
  const remainingMs = ref(0)
  let timer: number | null = null
  let elapsedFired = false

  function stop(): void {
    if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  function start(): void {
    stop()
    remainingMs.value = 0
    elapsedFired = false

    const clock = toValue(target)
    if (!clock?.endsAt) return
    const endAt = Date.parse(clock.endsAt)
    const anchor = clock.serverTime ? Date.parse(clock.serverTime) : Date.now()
    if (Number.isNaN(endAt) || Number.isNaN(anchor)) return
    const loadedAt = Date.now()

    const tick = () => {
      remainingMs.value = Math.max(0, endAt - anchor - (Date.now() - loadedAt))
      if (remainingMs.value <= 0) {
        stop()
        if (!elapsedFired) {
          elapsedFired = true
          options.onElapsed?.()
        }
      }
    }

    tick()
    timer = window.setInterval(tick, 1000)
  }

  watch(() => toValue(target), start, { immediate: true })
  onBeforeUnmount(stop)

  /** "3d 04h 12m 09s" / "04h 12m 09s"; empty when open-ended or elapsed. */
  const countdownText = computed(() => {
    const total = remainingMs.value
    if (total <= 0) return ''
    const days = Math.floor(total / 86400000)
    const hours = Math.floor((total % 86400000) / 3600000)
    const minutes = Math.floor((total % 3600000) / 60000)
    const seconds = Math.floor((total % 60000) / 1000)
    return days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
  })

  return {
    remainingMs,
    countdownText
  }
}

export default useCampaignCountdown
