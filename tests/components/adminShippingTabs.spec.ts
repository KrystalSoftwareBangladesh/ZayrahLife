import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import AdminShippingPage from '@/admin/pages/AdminShippingPage.vue'
import { getButton } from '../helpers'

/**
 * Component tests round 2 (issue #180): the admin shipping tabs
 * (delivery areas / methods / rates). The shipping store is mocked (its own
 * behaviour lives under tests/stores/shipping.spec.ts); these specs pin the
 * tab behaviour: per-tab search, create validation + payloads and deletes.
 */

const holder = vi.hoisted(() => ({ store: null as unknown }))

vi.mock('@/stores/admin/shippingStore', () => ({
  useShippingStore: () => holder.store
}))

// Permission seam (issue #170) — keep the gates open so these specs stay
// focused on the tab behaviour (same mock shape as customer360.spec.ts).
vi.mock('@/composables/useAdminPermissions', () => ({
  ADMIN_PERMISSIONS: new Proxy({}, { get: (_target, key) => String(key) }),
  useAdminPermissions: () => ({ can: () => true })
}))

interface ShippingStoreFake {
  zones: Array<Record<string, unknown>>
  methods: Array<Record<string, unknown>>
  rates: Array<Record<string, unknown>>
  loading: boolean
  error: string
  fetchAll: ReturnType<typeof vi.fn>
  saveZone: ReturnType<typeof vi.fn>
  saveMethod: ReturnType<typeof vi.fn>
  saveRate: ReturnType<typeof vi.fn>
  removeZone: ReturnType<typeof vi.fn>
  removeMethod: ReturnType<typeof vi.fn>
  removeRate: ReturnType<typeof vi.fn>
}

function freshStore(): ShippingStoreFake {
  return reactive({
    zones: [
      { id: 5, name: 'Inside Dhaka', code: 'DHK_IN', description: '', is_default: true, is_active: true, display_order: 1 },
      { id: 6, name: 'Outside Dhaka', code: 'DHK_OUT', description: '', is_default: false, is_active: true, display_order: 2 }
    ],
    methods: [
      { id: 2, name: 'Standard Delivery', code: 'STD', description: '', is_active: true, display_order: 1 }
    ],
    rates: [
      { id: 9, zone: 5, method: 2, zone_name: 'Inside Dhaka', method_name: 'Standard Delivery', base_charge: '5.00', free_shipping_threshold: null, is_active: true }
    ],
    loading: false,
    error: '',
    fetchAll: vi.fn(),
    saveZone: vi.fn(),
    saveMethod: vi.fn(),
    saveRate: vi.fn(),
    removeZone: vi.fn(),
    removeMethod: vi.fn(),
    removeRate: vi.fn()
  })
}

function store(): ShippingStoreFake {
  return holder.store as ShippingStoreFake
}

function mountPage(): VueWrapper {
  return mount(AdminShippingPage, {
    global: { stubs: { teleport: true } }
  })
}

describe('AdminShippingPage tabs', () => {
  beforeEach(() => {
    holder.store = freshStore()
  })

  it('loads everything on mount and lists the delivery areas tab first', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(store().fetchAll).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Inside Dhaka')
    expect(wrapper.text()).toContain('2 delivery areas')
    expect(wrapper.findAll('button').filter(button => button.text().trim() === 'Add Delivery Area')).toHaveLength(1)
  })

  it('switches between the areas, methods and rates tabs', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await getButton(wrapper, 'Delivery Methods').trigger('click')
    expect(wrapper.text()).toContain('Standard Delivery')
    expect(wrapper.text()).toContain('1 delivery methods')
    expect(wrapper.text()).not.toContain('Inside Dhaka')
    expect(wrapper.findAll('button').filter(button => button.text().trim() === 'Add Delivery Method')).toHaveLength(1)

    await getButton(wrapper, 'Rates').trigger('click')
    expect(wrapper.text()).toContain('1 rates')
    expect(wrapper.text()).toContain('৳5.00')
    expect(wrapper.findAll('button').filter(button => button.text().trim() === 'Add Rate')).toHaveLength(1)
  })

  it('filters each tab with its own search box', async () => {
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.get('input[placeholder="Search delivery areas..."]').setValue('outside')
    expect(wrapper.text()).toContain('Outside Dhaka')
    expect(wrapper.text()).not.toContain('Inside Dhaka')
    expect(wrapper.text()).toContain('1 delivery areas')

    // The methods tab has its own untouched filter.
    await getButton(wrapper, 'Delivery Methods').trigger('click')
    expect(wrapper.find('input[placeholder="Search delivery methods..."]').exists()).toBe(true)
    expect(wrapper.text()).toContain('1 delivery methods')

    await getButton(wrapper, 'Delivery Areas').trigger('click')
    await wrapper.get('input[placeholder="Search delivery areas..."]').setValue('nothing')
    expect(wrapper.text()).toContain('0 delivery areas')
  })

  it('validates the create form and saves a new delivery area', async () => {
    vi.mocked(store().saveZone).mockResolvedValue({ success: true })
    const wrapper = mountPage()
    await flushPromises()

    await getButton(wrapper, 'Add Delivery Area').trigger('click')
    expect(wrapper.text()).toContain('Add Delivery Area')

    await getButton(wrapper, 'Save').trigger('submit')
    expect(wrapper.text()).toContain('The name is required.')
    expect(store().saveZone).not.toHaveBeenCalled()

    await wrapper.get('input[placeholder="e.g. Inside Dhaka"]').setValue('  Sylhet  ')
    await getButton(wrapper, 'Save').trigger('submit')
    expect(wrapper.text()).toContain('The code is required.')

    await wrapper.get('input[placeholder="e.g. DHAKA_IN"]').setValue(' SYLHET ')
    await getButton(wrapper, 'Save').trigger('submit')
    await flushPromises()

    expect(store().saveZone).toHaveBeenCalledWith(null, {
      name: 'Sylhet',
      code: 'SYLHET',
      description: '',
      is_default: false,
      is_active: true,
      display_order: 0
    })
    expect(wrapper.text()).toContain('Delivery area saved.')
  })

  it('surfaces a save failure inside the form', async () => {
    vi.mocked(store().saveZone).mockResolvedValue({ success: false, error: 'That code is taken.' })
    const wrapper = mountPage()
    await flushPromises()

    await getButton(wrapper, 'Add Delivery Area').trigger('click')
    await wrapper.get('input[placeholder="e.g. Inside Dhaka"]').setValue('Sylhet')
    await wrapper.get('input[placeholder="e.g. DHAKA_IN"]').setValue('SYLHET')
    await getButton(wrapper, 'Save').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('That code is taken.')
  })

  it('removes a delivery area through the confirm modal', async () => {
    vi.mocked(store().removeZone).mockResolvedValue(true)
    // One row only: the action label must stay unambiguous.
    store().zones = store().zones.slice(0, 1)
    const wrapper = mountPage()
    await flushPromises()

    await getButton(wrapper, 'Delete').trigger('click')
    expect(wrapper.text()).toContain('Remove Inside Dhaka?')

    await getButton(wrapper, 'Remove').trigger('click')
    await flushPromises()

    expect(store().removeZone).toHaveBeenCalledWith(5)
  })
})
