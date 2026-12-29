import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import UserFormModal from '@/components/admin/users/UserFormModal.vue'
import RoleFormModal from '@/components/admin/users/RoleFormModal.vue'
import type { AdminUserListRow, PermissionEntry, RoleRecord } from '@/api/types'
import { getButton } from '../helpers'

/**
 * Component tests round 2 (issue #180): the admin users/roles forms.
 * Pure form components — no stores or APIs; the specs pin validation,
 * prefill on edit and the exact submit payloads.
 */

function mountUserForm(options: {
  user?: AdminUserListRow | null
  saving?: boolean
} = {}): VueWrapper {
  const wrapper = mount(UserFormModal, {
    props: {
      show: false,
      user: options.user ?? null,
      saving: options.saving ?? false
    },
    global: { stubs: { teleport: true } }
  })
  return wrapper
}

const userRow: AdminUserListRow = {
  id: 3,
  username: 'staffer',
  full_name: 'Staff Er',
  email: 'staff@example.com',
  phone: '01711000000',
  phone_verified: true,
  groups: []
}

async function openAndFill(wrapper: VueWrapper, fields: Record<string, string>): Promise<void> {
  await wrapper.setProps({ show: true })
  for (const [placeholder, value] of Object.entries(fields)) {
    await wrapper.get(`input[placeholder="${placeholder}"]`).setValue(value)
  }
}

describe('UserFormModal', () => {
  beforeEach(() => vi.clearAllMocks())

  it('requires a username and a matching password before emitting on create', async () => {
    const wrapper = mountUserForm()
    await wrapper.setProps({ show: true })

    await getButton(wrapper, 'Create User').trigger('submit')
    expect(wrapper.text()).toContain('Username is required.')
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.get('input[placeholder="username"]').setValue('  new-user  ')
    await getButton(wrapper, 'Create User').trigger('submit')
    expect(wrapper.text()).toContain('Password is required.')

    await wrapper.get('input[placeholder="Password"]').setValue('secret123')
    await wrapper.get('input[placeholder="Repeat password"]').setValue('different')
    await getButton(wrapper, 'Create User').trigger('submit')
    expect(wrapper.text()).toContain('The passwords do not match.')
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.get('input[placeholder="Repeat password"]').setValue('secret123')
    await getButton(wrapper, 'Create User').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.emitted('submit')![0]).toEqual([{
      username: 'new-user',
      password: 'secret123',
      confirm_password: 'secret123',
      first_name: null,
      middle_name: null,
      last_name: null,
      email: null,
      phone: null
    }])
  })

  it('prefills on edit and submits an update without password fields', async () => {
    const wrapper = mountUserForm({ user: userRow })
    await openAndFill(wrapper, {})

    // The edit modal is titled after the user and has no password fields.
    expect(wrapper.text()).toContain('Edit staffer')
    expect(wrapper.find('input[placeholder="Password"]').exists()).toBe(false)
    expect((wrapper.get('input[placeholder="username"]').element as HTMLInputElement).value).toBe('staffer')
    expect((wrapper.get('input[placeholder="user@example.com"]').element as HTMLInputElement).value).toBe('staff@example.com')

    await wrapper.get('input[placeholder="First"]').setValue('Sam')
    await getButton(wrapper, 'Save Changes').trigger('submit')

    expect(wrapper.emitted('submit')![0]).toEqual([{
      username: 'staffer',
      first_name: 'Sam',
      middle_name: null,
      last_name: null,
      email: 'staff@example.com',
      phone: '01711000000'
    }])
  })

  it('disables the submit while saving', async () => {
    const wrapper = mountUserForm({ saving: true })
    await openAndFill(wrapper, {})
    expect(getButton(wrapper, 'Saving...').attributes('disabled')).toBeDefined()
  })
})

const permissions: PermissionEntry[] = [
  { id: 1, name: 'Can add category', codename: 'add_category' },
  { id: 2, name: 'Can change category', codename: 'change_category' },
  { id: 3, name: 'Can view request log', codename: 'view_requestlog' }
]

function mountRoleForm(options: {
  role?: RoleRecord | null
  saving?: boolean
} = {}): VueWrapper {
  return mount(RoleFormModal, {
    props: {
      show: false,
      role: options.role ?? null,
      permissions,
      saving: options.saving ?? false
    },
    global: { stubs: { teleport: true } }
  })
}

describe('RoleFormModal', () => {
  it('requires a role name and submits the checked permission set', async () => {
    const wrapper = mountRoleForm()
    await wrapper.setProps({ show: true })

    await getButton(wrapper, 'Create Role').trigger('submit')
    expect(wrapper.text()).toContain('Role name is required.')
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.get('input[placeholder="e.g. Store Manager"]').setValue('  Store Manager  ')
    // Toggle two permissions on (one off again) and submit.
    const boxes = wrapper.findAll('input[type="checkbox"]')
    await boxes[0]!.setValue(true)
    await boxes[1]!.setValue(true)
    await boxes[1]!.setValue(false)
    expect(wrapper.text()).toContain('1 selected')

    await getButton(wrapper, 'Create Role').trigger('submit')
    expect(wrapper.emitted('submit')![0]).toEqual([{
      name: 'Store Manager',
      permission_ids: [1]
    }])
  })

  it('filters the permission list and says so when nothing matches', async () => {
    const wrapper = mountRoleForm()
    await wrapper.setProps({ show: true })

    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(3)

    // Matches on codename as well as display name.
    await wrapper.get('input[placeholder="Search permissions..."]').setValue('request')
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('view_requestlog')

    await wrapper.get('input[placeholder="Search permissions..."]').setValue('nothing-here')
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(0)
    expect(wrapper.text()).toContain('No permissions match.')
  })

  it('prefills the name and permission set on edit and saves changes', async () => {
    const role: RoleRecord = {
      id: 4,
      name: 'Catalog Editor',
      permissions: [{ id: 2, name: 'Can change category', codename: 'change_category' }]
    }
    const wrapper = mountRoleForm({ role })
    await wrapper.setProps({ show: true })

    expect(wrapper.text()).toContain('Edit Catalog Editor')
    expect((wrapper.get('input[placeholder="e.g. Store Manager"]').element as HTMLInputElement).value).toBe('Catalog Editor')
    expect(wrapper.text()).toContain('1 selected')

    await getButton(wrapper, 'Save Changes').trigger('submit')
    expect(wrapper.emitted('submit')![0]).toEqual([{
      name: 'Catalog Editor',
      permission_ids: [2]
    }])
  })
})
