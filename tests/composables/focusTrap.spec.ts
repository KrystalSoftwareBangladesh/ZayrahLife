import { describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { getFocusableElements, useFocusTrap } from '@/composables/useFocusTrap'

/** Dispatches a keydown on `document` and returns whether it was cancelled. */
function pressKey(key: string, shiftKey = false): boolean {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, shiftKey })
  document.dispatchEvent(event)
  return event.defaultPrevented
}

interface HarnessProps {
  active: boolean
}

/** Minimal overlay shell: a trigger outside the trap and a panel inside it. */
function harness() {
  return defineComponent({
    props: { active: { type: Boolean, default: true } },
    setup(props: HarnessProps) {
      const panel = ref<HTMLElement | null>(null)
      const escapeCount = ref(0)
      useFocusTrap(panel, {
        active: () => props.active,
        onEscape: () => {
          escapeCount.value += 1
        }
      })
      return { panel, escapeCount }
    },
    template: `
      <div>
        <button class="trigger">Trigger</button>
        <div ref="panel" tabindex="-1" class="panel">
          <button class="one">One</button>
          <button class="two">Two</button>
          <button disabled class="off">Off</button>
          <button class="three">Three</button>
          <div aria-hidden="true"><button class="hidden">Hidden</button></div>
        </div>
      </div>
    `
  })
}

async function settle(): Promise<void> {
  await nextTick()
  await nextTick()
}

describe('useFocusTrap', () => {
  it('collects only tabbable elements, skipping disabled and aria-hidden ones', () => {
    const wrapper = mount(harness(), { attachTo: document.body })
    const focusables = getFocusableElements(wrapper.find('.panel').element as HTMLElement)
    expect(focusables.map(element => element.className)).toEqual(['one', 'two', 'three'])
  })

  it('moves focus to the first focusable element on activation', async () => {
    const wrapper = mount(harness(), { attachTo: document.body })
    await settle()

    expect(document.activeElement).toBe(wrapper.find('.one').element)
  })

  it('wraps Tab from the last element to the first', async () => {
    const wrapper = mount(harness(), { attachTo: document.body })
    await settle()
    ;(wrapper.find('.three').element as HTMLElement).focus()

    const prevented = pressKey('Tab')

    expect(prevented).toBe(true)
    expect(document.activeElement).toBe(wrapper.find('.one').element)
  })

  it('wraps Shift+Tab from the first element to the last', async () => {
    const wrapper = mount(harness(), { attachTo: document.body })
    await settle()
    ;(wrapper.find('.one').element as HTMLElement).focus()

    const prevented = pressKey('Tab', true)

    expect(prevented).toBe(true)
    expect(document.activeElement).toBe(wrapper.find('.three').element)
  })

  it('pulls focus back inside when it is outside the container', async () => {
    const wrapper = mount(harness(), { attachTo: document.body })
    await settle()
    ;(wrapper.find('.trigger').element as HTMLElement).focus()

    pressKey('Tab')

    expect(document.activeElement).toBe(wrapper.find('.one').element)
  })

  it('calls onEscape on Escape without trapping the key', async () => {
    const wrapper = mount(harness(), { attachTo: document.body })
    await settle()

    const prevented = pressKey('Escape')

    expect(prevented).toBe(false)
    expect(wrapper.vm.escapeCount).toBe(1)
  })

  it('ignores keys while inactive', async () => {
    const wrapper = mount(harness(), { props: { active: false }, attachTo: document.body })
    await settle()

    pressKey('Tab')
    pressKey('Escape')

    expect(wrapper.vm.escapeCount).toBe(0)
    expect(document.activeElement).not.toBe(wrapper.find('.one').element)
  })

  it('restores focus to the previously focused element on deactivation', async () => {
    const wrapper = mount(harness(), { props: { active: false }, attachTo: document.body })
    await settle()
    const trigger = wrapper.find('.trigger').element as HTMLElement
    trigger.focus()

    await wrapper.setProps({ active: true })
    await settle()
    expect(document.activeElement).toBe(wrapper.find('.one').element)

    await wrapper.setProps({ active: false })
    await settle()
    expect(document.activeElement).toBe(trigger)
  })
})
