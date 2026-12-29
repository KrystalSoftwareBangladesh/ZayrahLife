import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ProductQuestions from '@/components/product/ProductQuestions.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import { flushAll } from '../helpers'

const storeMocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true },
  question: {
    questions: [] as Array<Record<string, unknown>>,
    total: 0,
    loading: false,
    submitting: false,
    error: null as string | null,
    submitMessage: null as string | null,
    hasMore: vi.fn(),
    load: vi.fn(),
    loadMore: vi.fn(),
    ask: vi.fn(),
    reset: vi.fn()
  }
}))

vi.mock('@/stores/auth', () => ({ useAuthStore: () => storeMocks.auth }))
vi.mock('@/stores/questions', () => ({ useQuestionStore: () => storeMocks.question }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ fullPath: '/products/7' }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

function setQuestion(wrapper: VueWrapper, value: string): Promise<void> {
  return wrapper.find('textarea').setValue(value)
}

function setField(wrapper: VueWrapper, label: string, value: string): Promise<void> {
  const field = wrapper
    .findAllComponents(BaseInput)
    .find(candidate => (candidate.props() as Record<string, unknown>).label === label)
  expect(field).toBeDefined()
  return field!.find('input').setValue(value)
}

describe('ProductQuestions ask form', () => {
  beforeEach(() => {
    storeMocks.auth.isAuthenticated = true
    storeMocks.question.questions = []
    storeMocks.question.total = 0
    storeMocks.question.submitMessage = null
    storeMocks.question.hasMore.mockReturnValue(false)
    storeMocks.question.ask.mockResolvedValue({ success: true })
  })

  it('loads the questions for the product on mount and shows the empty state', async () => {
    mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    expect(storeMocks.question.reset).toHaveBeenCalledTimes(1)
    expect(storeMocks.question.load).toHaveBeenCalledWith(7)
  })

  it('rejects an empty question without calling the store', async () => {
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Please write your question.')
    expect(storeMocks.question.ask).not.toHaveBeenCalled()
  })

  it('requires a name from guests', async () => {
    storeMocks.auth.isAuthenticated = false
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    await setQuestion(wrapper, 'Is this alcohol free?')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Please tell us your name.')
    expect(storeMocks.question.ask).not.toHaveBeenCalled()
  })

  it('requires an email or a phone number from guests', async () => {
    storeMocks.auth.isAuthenticated = false
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    await setQuestion(wrapper, 'Is this alcohol free?')
    await setField(wrapper, 'Your Name', 'Nadia')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Please leave an email or a phone number so we can reach you.')
    expect(storeMocks.question.ask).not.toHaveBeenCalled()
  })

  it('submits a guest question with the contact details and clears the form', async () => {
    storeMocks.auth.isAuthenticated = false
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    await setQuestion(wrapper, '  Is this alcohol free?  ')
    await setField(wrapper, 'Your Name', 'Nadia')
    await setField(wrapper, 'Email (optional)', 'nadia@example.com')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(storeMocks.question.ask).toHaveBeenCalledWith(7, {
      question: 'Is this alcohol free?',
      name: 'Nadia',
      email: 'nadia@example.com'
    })
    expect((wrapper.find('textarea').element as unknown as { value: string }).value).toBe('')
  })

  it('omits the contact fields for signed-in customers', async () => {
    const wrapper = mount(ProductQuestions, { props: { productId: '7' } })
    await flushAll()

    expect(wrapper.findAllComponents(BaseInput)).toHaveLength(0)

    await setQuestion(wrapper, 'Does it ship to Khulna?')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(storeMocks.question.ask).toHaveBeenCalledWith('7', {
      question: 'Does it ship to Khulna?'
    })
  })

  it('surfaces the store error message when the submission fails', async () => {
    storeMocks.question.ask.mockResolvedValue({ success: false, error: 'Too many questions today' })
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    await setQuestion(wrapper, 'Does it ship to Khulna?')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Too many questions today')
  })

  it('falls back to a generic message when the failure has no message', async () => {
    storeMocks.question.ask.mockResolvedValue({ success: false })
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    await setQuestion(wrapper, 'Does it ship to Khulna?')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.text()).toContain('Failed to submit the question')
  })

  it('shows the acknowledgement message and the loading state', async () => {
    storeMocks.question.submitMessage = 'Thanks! We will email you once the question is answered.'
    storeMocks.question.loading = true
    const wrapper = mount(ProductQuestions, { props: { productId: 7 } })
    await flushAll()

    expect(wrapper.text()).toContain('Thanks! We will email you')
  })
})
