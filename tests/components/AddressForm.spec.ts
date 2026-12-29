import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import BaseInput from '@/components/common/BaseInput.vue'
import AddressForm from '@/components/account/AddressForm.vue'
import type { AvailableShippingZone, CustomerAddress } from '@/api/types'
import { flushAll } from '../helpers'

const addressStoreMocks = vi.hoisted(() => ({
  zones: [] as AvailableShippingZone[],
  fetchZones: vi.fn()
}))

vi.mock('@/stores/addresses', () => ({
  useAddressStore: () => addressStoreMocks
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ fullPath: '/profile' }),
  RouterLink: { name: 'RouterLink', template: '<a><slot /></a>' }
}))

function fillField(wrapper: VueWrapper, label: string, value: string): Promise<void> {
  const field = wrapper
    .findAllComponents(BaseInput)
    .find(candidate => (candidate.props() as Record<string, unknown>).label === label)
  expect(field).toBeDefined()
  return field!.find('input').setValue(value)
}

const VALID_FILL: Array<[string, string]> = [
  ['First Name', 'Nadia'],
  ['Last Name', 'Islam'],
  ['Phone', '01811000000'],
  ['Postcode', '1305'],
  ['Address Line 1', 'House 9, Road 5'],
  ['City', 'Chattogram'],
  ['State / Division', 'Chattogram']
]

async function fillValid(wrapper: VueWrapper): Promise<void> {
  for (const [label, value] of VALID_FILL) {
    await fillField(wrapper, label, value)
  }
}

function errorTexts(wrapper: VueWrapper): string[] {
  return wrapper.findAll('p').map(paragraph => paragraph.text())
}

describe('AddressForm validation', () => {
  beforeEach(() => {
    addressStoreMocks.zones = []
    addressStoreMocks.fetchZones.mockReset()
  })

  it('marks every required field when submitted empty and emits nothing', async () => {
    const wrapper = mount(AddressForm, { props: { addressType: 'SHIPPING' } })
    await flushAll()

    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.emitted('submit')).toBeUndefined()
    // One "Required" error per required text field.
    const required = errorTexts(wrapper).filter(text => text === 'Required')
    expect(required).toHaveLength(7)
  })

  it('requires a delivery area when zones are available', async () => {
    addressStoreMocks.zones = [
      { id: 3, name: 'Dhaka Metro', code: 'DHK', description: '', is_default: true, display_order: 1 }
    ]
    const wrapper = mount(AddressForm, { props: { addressType: 'SHIPPING' } })
    await flushAll()

    await fillValid(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.text()).toContain('Required')
  })

  it('emits a trimmed payload for a valid new address', async () => {
    addressStoreMocks.zones = [
      { id: 3, name: 'Dhaka Metro', code: 'DHK', description: '', is_default: true, display_order: 1 }
    ]
    const wrapper = mount(AddressForm, { props: { addressType: 'SHIPPING' } })
    await flushAll()

    await fillValid(wrapper)
    await wrapper.find('select').setValue('3')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    const emitted = wrapper.emitted('submit')
    expect(emitted).toHaveLength(1)
    expect(emitted![0][0]).toEqual({
      address_type: 'SHIPPING',
      first_name: 'Nadia',
      last_name: 'Islam',
      phone: '01811000000',
      address_1: 'House 9, Road 5',
      address_2: undefined,
      city: 'Chattogram',
      state: 'Chattogram',
      postcode: '1305',
      country: 'Bangladesh',
      shipping_zone: 3
    })
  })

  it('prefills an existing address and submits the changed values', async () => {
    const existing: CustomerAddress = {
      id: 5,
      address_type: 'SHIPPING',
      first_name: 'Ayesha',
      last_name: 'Rahman',
      phone: '01711000000',
      city: 'Dhaka',
      state: 'Dhaka',
      country: 'Bangladesh',
      address_1: 'House 1, Road 2',
      postcode: '1207'
    }
    const wrapper = mount(AddressForm, {
      props: { address: existing, addressType: 'SHIPPING' }
    })
    await flushAll()

    expect(wrapper.find('button[type="submit"]').text()).toBe('Save Changes')

    await fillField(wrapper, 'City', 'Sylhet')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    const payload = wrapper.emitted('submit')![0][0] as Record<string, unknown>
    expect(payload.first_name).toBe('Ayesha')
    expect(payload.city).toBe('Sylhet')
  })

  it('allows changing the address type only when enabled', async () => {
    const fixed = mount(AddressForm, { props: { addressType: 'SHIPPING' } })
    expect(fixed.find('select').exists()).toBe(false)

    addressStoreMocks.zones = [
      { id: 3, name: 'Dhaka Metro', code: 'DHK', description: '', is_default: true, display_order: 1 }
    ]
    const wrapper = mount(AddressForm, {
      props: { addressType: 'SHIPPING', allowTypeChange: true }
    })
    await flushAll()

    const typeSelect = wrapper.findAll('select')[0]
    expect(typeSelect.findAll('option').length).toBe(2)
    await typeSelect.setValue('BILLING')
    await fillValid(wrapper)
    await wrapper.findAll('select')[1].setValue('3')
    await wrapper.find('form').trigger('submit')
    await flushAll()

    expect(wrapper.emitted('submit')![0][0]).toMatchObject({ address_type: 'BILLING' })
  })

  it('emits cancel from the cancel button and renders the parent error', async () => {
    const wrapper = mount(AddressForm, {
      props: { addressType: 'SHIPPING', error: 'Address limit reached' }
    })
    await flushAll()

    expect(wrapper.text()).toContain('Address limit reached')
    await wrapper.findAll('button').find(button => button.text() === 'Cancel')!.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('fetches the delivery areas once on mount', async () => {
    mount(AddressForm, { props: { addressType: 'SHIPPING' } })
    await flushAll()

    expect(addressStoreMocks.fetchZones).toHaveBeenCalledTimes(1)
  })
})
