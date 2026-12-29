import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'

/**
 * Keyboard focus management for overlay UI (issue #181). While the trap is
 * active, Tab and Shift+Tab cycle inside `container`, Escape optionally closes
 * the overlay, and focus returns to the trigger element once the trap
 * deactivates. Used by `BaseModal`, so every modal in the storefront and the
 * admin panel gets the same behaviour.
 */

/** Selector for the keyboard-reachable elements inside the container. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

/**
 * The tabbable elements of `container`, in DOM order, skipping anything in an
 * `aria-hidden` subtree.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    element => !element.closest('[aria-hidden="true"]')
  )
}

export interface FocusTrapOptions {
  /** Trap while truthy: a `Ref<boolean>` (e.g. `computed(() => props.show)`) or a getter. */
  active: Ref<boolean> | (() => boolean)
  /** Called when Escape is pressed while active. Omit to let Escape bubble. */
  onEscape?: () => void
  /** Focused on activation instead of the first focusable element. */
  initialFocus?: Ref<HTMLElement | null>
  /** Return focus to the previously focused element on deactivation (default `true`). */
  restoreFocus?: boolean
}

export function useFocusTrap(
  container: Ref<HTMLElement | null>,
  options: FocusTrapOptions
): void {
  let previouslyFocused: HTMLElement | null = null

  const isActive = (): boolean =>
    typeof options.active === 'function' ? options.active() : options.active.value

  const handleKeydown = (event: KeyboardEvent): void => {
    if (!isActive() || !container.value) return

    if (event.key === 'Escape') {
      if (options.onEscape) {
        event.stopPropagation()
        options.onEscape()
      }
      return
    }

    if (event.key !== 'Tab') return

    const focusables = getFocusableElements(container.value)
    const first = focusables[0]
    const last = focusables[focusables.length - 1]

    if (!first || !last) {
      // Nothing tabbable inside: keep focus on the container itself.
      event.preventDefault()
      container.value.focus()
      return
    }

    const activeElement = document.activeElement as HTMLElement | null
    const inside = activeElement != null && container.value.contains(activeElement)

    if (event.shiftKey) {
      if (!inside || activeElement === first) {
        event.preventDefault()
        last.focus()
      }
    } else if (!inside || activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  watch(
    () => isActive(),
    async (active) => {
      if (active) {
        previouslyFocused = document.activeElement as HTMLElement | null
        document.addEventListener('keydown', handleKeydown, true)
        // The overlay renders with the same tick as the activation: wait for
        // the DOM so the container and its focusables exist.
        await nextTick()
        if (!isActive() || !container.value) return
        const target =
          options.initialFocus?.value ??
          getFocusableElements(container.value)[0] ??
          container.value
        target.focus()
      } else {
        document.removeEventListener('keydown', handleKeydown, true)
        if (options.restoreFocus !== false && previouslyFocused) {
          previouslyFocused.focus()
        }
        previouslyFocused = null
      }
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleKeydown, true)
  })
}
