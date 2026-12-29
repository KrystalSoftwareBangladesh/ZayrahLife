import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import AdminCustomerDetailPage from '@/admin/pages/AdminCustomerDetailPage.vue'
import { getButton } from '../helpers'

/**
 * Component tests round 2 (issue #180): the customer-360 tabs.
 * The customer store and the router are mocked; the five tab panels are
 * stubbed so the specs pin the page-level behaviour: the 360 loading on
 * mount, tab switching + the props each panel receives, and the inline
 * notes editing flow.
 */

const holder = vi.hoisted(() => ({
  store: null as unknown,
  back: vi.fn()
}))

vi.mock('@/stores/admin/customerStore', () => ({
  useCustomerStore: () => holder.store
}))

vi.mock('@/composables/useAdminPermissions', () => ({
  ADMIN_PERMISSIONS: new Proxy({}, { get: (_target, key) => String(key) }),
  useAdminPermissions: () => ({ can: () => true })
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: '42' }, fullPath: '/admin/customers/42' }),
  useRouter: () => ({ back: holder.back, push: vi.fn() }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

function panel(name: string, marker: string) {
  return {
    name,
    props: ['summary', 'loading', 'error', 'cart', 'items', 'hasNext', 'addresses', 'verification', 'phoneHistory', 'verificationLoading', 'phoneHistoryLoading', 'verificationError', 'phoneHistoryError'],
    template: `<div class="${marker}" />`
  }
}

const SummaryStub = panel('CustomerSummaryCards', 'stub-summary')
const CartStub = panel('CustomerCartTab', 'stub-cart')
const WishlistStub = panel('CustomerWishlistTab', 'stub-wishlist')
const AddressesStub = panel('CustomerAddressesTab', 'stub-addresses')
const VerificationStub = panel('CustomerVerificationTab', 'stub-verification')

interface Customer360StoreFake {
  currentCustomer: Record<string, unknown> | null
  loading: boolean
  error: string
  summaryView: Record<string, unknown>
  cart: unknown[]
  wishlist: unknown[]
  addresses: unknown[]
  verification: Record<string, unknown> | null
  phoneVerifications: unknown[]
  wishlistPagination: { page: number; hasNext: boolean }
  sectionLoading: Record<string, boolean>
  sectionErrors: Record<string, string>
  getCustomerById: ReturnType<typeof vi.fn>
  fetchCustomer360: ReturnType<typeof vi.fn>
  fetchCustomerWishlist: ReturnType<typeof vi.fn>
  resetCustomer360: ReturnType<typeof vi.fn>
  updateCustomer: ReturnType<typeof vi.fn>
  convertCustomerToStaff: ReturnType<typeof vi.fn>
  toggleSmsOptOut: ReturnType<typeof vi.fn>
  changeCustomerPhone: ReturnType<typeof vi.fn>
}

function freshStore(): Customer360StoreFake {
  return reactive({
    currentCustomer: {
      id: 42,
      full_name: 'Ayesha Rahman',
      email: 'ayesha@example.com',
      phone: '01711000000',
      is_active: true,
      customer_type: 'WEBSITE',
      notes: 'Prefers evening delivery.',
      sms_marketing_opt_out: false
    },
    loading: false,
    error: '',
    summaryView: { totalOrders: 3 },
    cart: [{ id: 1, name: 'Linen Shirt' }],
    wishlist: [],
    addresses: [],
    verification: null,
    phoneVerifications: [],
    wishlistPagination: { page: 1, hasNext: false },
    sectionLoading: {},
    sectionErrors: {},
    getCustomerById: vi.fn(),
    fetchCustomer360: vi.fn(),
    fetchCustomerWishlist: vi.fn(),
    resetCustomer360: vi.fn(),
    updateCustomer: vi.fn().mockResolvedValue(undefined),
    convertCustomerToStaff: vi.fn(),
    toggleSmsOptOut: vi.fn(),
    changeCustomerPhone: vi.fn()
  })
}

function store(): Customer360StoreFake {
  return holder.store as Customer360StoreFake
}

function mountPage(): VueWrapper {
  return mount(AdminCustomerDetailPage, {
    global: {
      stubs: {
        teleport: true,
        CustomerSummaryCards: SummaryStub,
        CustomerCartTab: CartStub,
        CustomerWishlistTab: WishlistStub,
        CustomerAddressesTab: AddressesStub,
        CustomerVerificationTab: VerificationStub
      }
    }
  })
}

describe('AdminCustomerDetailPage tabs', () => {
  beforeEach(() => {
    holder.store = freshStore()
    holder.back.mockClear()
  })

  it('loads the customer 360 on mount and shows the summary tab first', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(store().resetCustomer360).toHaveBeenCalledTimes(1)
    expect(store().getCustomerById).toHaveBeenCalledWith(42)
    expect(store().fetchCustomer360).toHaveBeenCalledWith(42)

    expect(wrapper.find('.stub-summary').exists()).toBe(true)
    expect(wrapper.find('.stub-cart').exists()).toBe(false)
    expect(wrapper.findComponent(SummaryStub).props('summary')).toEqual({ totalOrders: 3 })
    expect(wrapper.text()).toContain('Ayesha Rahman')
  })

  it('switches tabs and passes each panel its slice of the 360', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await getButton(wrapper, 'Cart').trigger('click')
    expect(wrapper.find('.stub-cart').exists()).toBe(true)
    expect(wrapper.find('.stub-summary').exists()).toBe(false)
    expect(wrapper.findComponent(CartStub).props('cart')).toHaveLength(1)

    await getButton(wrapper, 'Wishlist').trigger('click')
    expect(wrapper.findComponent(WishlistStub).props('hasNext')).toBe(false)

    await getButton(wrapper, 'Addresses').trigger('click')
    expect(wrapper.find('.stub-addresses').exists()).toBe(true)

    await getButton(wrapper, 'Verification').trigger('click')
    expect(wrapper.find('.stub-verification').exists()).toBe(true)
    expect(wrapper.findComponent(VerificationStub).props('verification')).toBeNull()
  })

  it('loads more wishlist pages from the panel event', async () => {
    store().wishlistPagination = { page: 1, hasNext: true }
    const wrapper = mountPage()
    await flushPromises()

    await getButton(wrapper, 'Wishlist').trigger('click')
    wrapper.findComponent(WishlistStub).vm.$emit('load-more')
    await flushPromises()

    expect(store().fetchCustomerWishlist).toHaveBeenCalledWith(42, 2, true)
  })

  it('edits and saves the customer notes inline', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Prefers evening delivery.')
    // Two "Edit" buttons exist (profile + notes); the notes one comes second.
    const editButtons = wrapper.findAll('button').filter(button => button.text().trim() === 'Edit')
    expect(editButtons).toHaveLength(2)
    await editButtons[1]!.trigger('click')

    const textarea = wrapper.get('textarea')
    expect((textarea.element as HTMLTextAreaElement).value).toBe('Prefers evening delivery.')
    await textarea.setValue('New note')
    await getButton(wrapper, 'Save').trigger('click')
    await flushPromises()

    expect(store().updateCustomer).toHaveBeenCalledWith(42, { notes: 'New note' })
  })

  it('shows loading and not-found states', async () => {
    store().loading = true
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Loading customer...')
    expect(wrapper.find('.stub-summary').exists()).toBe(false)

    store().loading = false
    store().currentCustomer = null
    await flushPromises()
    expect(wrapper.text()).toContain('Customer not found')
  })
})
