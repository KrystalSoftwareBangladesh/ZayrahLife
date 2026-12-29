import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { companySettingsApi } from '@/api/companySettings'
import { orderNotificationRecipientsApi } from '@/api/notifications'
import type {
  CompanySettings,
  OrderNotificationRecipient,
  PaginatedResponse
} from '@/api/types'
import { useNotificationStore } from '@/stores/admin/notificationStore'
import { useSettingsStore } from '@/stores/admin/settingsStore'
import { apiError } from '../helpers'

vi.mock('@/api/companySettings', () => ({
  companySettingsApi: {
    get: vi.fn(),
    update: vi.fn(),
    uploadLogo: vi.fn(),
    removeLogo: vi.fn()
  }
}))

vi.mock('@/api/notifications', () => ({
  orderNotificationRecipientsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  }
}))

function settings(overrides: Partial<CompanySettings> = {}): CompanySettings {
  return {
    name: 'ZayrahLife',
    address: 'Dhaka',
    phone: '+8801',
    email: 'hello@example.com',
    website: 'https://example.com',
    tax_id_label: 'BIN',
    tax_id: '123',
    invoice_footer_note: 'Thank you',
    logo_url: null,
    effective: {
      name: 'ZayrahLife',
      address: 'Dhaka',
      phone: '+8801',
      email: 'hello@example.com',
      website: 'https://example.com',
      tax_id_label: 'BIN',
      tax_id: '123',
      invoice_footer_note: 'Thank you',
      has_logo: false
    },
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

function recipient(id: number, email: string): OrderNotificationRecipient {
  return {
    id,
    email,
    name: 'Warehouse',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z'
  }
}

describe('company settings store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads the settings and saves partial updates', async () => {
    vi.mocked(companySettingsApi.get).mockResolvedValue(settings())
    vi.mocked(companySettingsApi.update).mockResolvedValue(settings({ name: 'ZayrahLife Ltd' }))
    const store = useSettingsStore()

    await store.fetchSettings()
    expect(store.settings?.name).toBe('ZayrahLife')

    const saved = await store.saveSettings({ name: 'ZayrahLife Ltd' })
    expect(companySettingsApi.update).toHaveBeenCalledWith({ name: 'ZayrahLife Ltd' })
    expect(saved.success).toBe(true)
    expect(store.settings?.name).toBe('ZayrahLife Ltd')
    expect(store.saving).toBe(false)
  })

  it('surfaces readable save errors', async () => {
    vi.mocked(companySettingsApi.get).mockResolvedValue(settings())
    vi.mocked(companySettingsApi.update).mockRejectedValue(
      apiError('Request failed', { errors: { email: ['Enter a valid email address.'] } }, 400)
    )
    const store = useSettingsStore()

    await store.fetchSettings()
    const saved = await store.saveSettings({ email: 'nope' })

    expect(saved.success).toBe(false)
    expect(saved.error).toBe('Enter a valid email address.')
  })

  it('uploads and removes the logo', async () => {
    vi.mocked(companySettingsApi.get).mockResolvedValue(settings())
    vi.mocked(companySettingsApi.uploadLogo).mockResolvedValue(
      settings({ logo_url: 'https://cdn.example.com/logo.png' })
    )
    vi.mocked(companySettingsApi.removeLogo).mockResolvedValue(undefined)
    const store = useSettingsStore()

    await store.fetchSettings()
    const uploaded = await store.uploadLogo(new File(['x'], 'logo.png', { type: 'image/png' }))
    expect(uploaded.success).toBe(true)
    expect(store.settings?.logo_url).toBe('https://cdn.example.com/logo.png')

    const removed = await store.removeLogo()
    expect(removed.success).toBe(true)
    expect(store.settings?.logo_url).toBeNull()
    expect(store.settings?.effective.has_logo).toBe(false)
  })

  it('reads logo format/size refusals from the API', async () => {
    vi.mocked(companySettingsApi.uploadLogo).mockRejectedValue(
      apiError('Request failed', { errors: { logo: ['Upload a valid image.'] } }, 400)
    )
    const store = useSettingsStore()

    const uploaded = await store.uploadLogo(new File(['x'], 'logo.txt', { type: 'text/plain' }))

    expect(uploaded.success).toBe(false)
    expect(uploaded.error).toBe('Upload a valid image.')
  })
})

describe('order notification store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('adds, edits and removes recipients', async () => {
    vi.mocked(orderNotificationRecipientsApi.list).mockResolvedValue(
      page([recipient(1, 'warehouse@example.com')])
    )
    vi.mocked(orderNotificationRecipientsApi.create).mockResolvedValue(recipient(2, 'boss@example.com'))
    vi.mocked(orderNotificationRecipientsApi.update).mockResolvedValue({
      ...recipient(1, 'warehouse@example.com'),
      is_active: false
    })
    vi.mocked(orderNotificationRecipientsApi.remove).mockResolvedValue(undefined)
    const store = useNotificationStore()

    await store.fetchRecipients()
    expect(store.recipients).toHaveLength(1)

    const created = await store.createRecipient({ email: 'boss@example.com', name: 'Boss' })
    expect(orderNotificationRecipientsApi.create).toHaveBeenCalledWith({ email: 'boss@example.com', name: 'Boss' })
    expect(created.success).toBe(true)

    const updated = await store.updateRecipient(1, { email: 'warehouse@example.com', is_active: false })
    expect(updated.result?.is_active).toBe(false)

    const removed = await store.removeRecipient(1)
    expect(removed.success).toBe(true)
    expect(orderNotificationRecipientsApi.remove).toHaveBeenCalledWith(1)
  })

  it('surfaces backend errors when adding fails', async () => {
    vi.mocked(orderNotificationRecipientsApi.list).mockResolvedValue(page([]))
    vi.mocked(orderNotificationRecipientsApi.create).mockRejectedValue(
      apiError('Request failed', { errors: { email: ['Enter a valid email address.'] } }, 400)
    )
    const store = useNotificationStore()

    const created = await store.createRecipient({ email: 'nope' })

    expect(created.success).toBe(false)
    expect(created.error).toBe('Enter a valid email address.')
  })
})

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}
