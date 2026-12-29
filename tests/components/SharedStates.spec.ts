import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

describe('ErrorState', () => {
  it('renders the formatted message and a retry action', async () => {
    const wrapper = mount(ErrorState, {
      props: { message: 'Failed to load your addresses' }
    })

    expect(wrapper.text()).toContain('Something went wrong')
    expect(wrapper.text()).toContain('Failed to load your addresses')
    expect(wrapper.attributes('role')).toBe('alert')

    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('supports a custom title and hides the retry action when not retryable', () => {
    const wrapper = mount(ErrorState, {
      props: {
        message: 'Session expired',
        title: 'Please sign in again',
        retryable: false
      }
    })

    expect(wrapper.text()).toContain('Please sign in again')
    expect(wrapper.find('button').exists()).toBe(false)
  })
})

describe('EmptyState', () => {
  it('renders the title, description and action', async () => {
    const wrapper = mount(EmptyState, {
      props: {
        title: 'Your wishlist is empty.',
        description: 'Tap the heart on any product to save it here.',
        actionLabel: 'Browse Products'
      }
    })

    expect(wrapper.text()).toContain('Your wishlist is empty.')
    expect(wrapper.text()).toContain('Tap the heart on any product to save it here.')

    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('action')).toHaveLength(1)
  })

  it('omits the description and action when not provided', () => {
    const wrapper = mount(EmptyState, {
      props: { title: 'Nothing here yet.' }
    })

    expect(wrapper.text()).toContain('Nothing here yet.')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.findAll('p')).toHaveLength(1)
  })

  it('accepts a custom icon slot', () => {
    const wrapper = mount(EmptyState, {
      props: { title: 'No orders yet.' },
      slots: { icon: '<span data-test="custom-icon">X</span>' }
    })

    expect(wrapper.find('[data-test="custom-icon"]').exists()).toBe(true)
  })
})
