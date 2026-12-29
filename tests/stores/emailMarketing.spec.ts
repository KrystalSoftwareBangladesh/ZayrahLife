import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { emailCampaignsApi, emailContactListsApi, emailTemplatesApi } from '@/api/email'
import { customersApi } from '@/api/customers'
import type {
  EmailCampaign,
  EmailCampaignPreview,
  EmailCampaignSendResult,
  EmailLog,
  EmailTemplate,
  EmailTemplatePreview,
  PaginatedResponse
} from '@/api/types'
import { useEmailCampaignStore } from '@/stores/admin/emailCampaignStore'
import { useEmailTemplateStore } from '@/stores/admin/emailTemplateStore'
import { apiError } from '../helpers'

vi.mock('@/api/email', () => ({
  emailTemplatesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    preview: vi.fn()
  },
  emailCampaignsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    preview: vi.fn(),
    send: vi.fn(),
    cancel: vi.fn(),
    testSend: vi.fn(),
    summary: vi.fn()
  },
  emailContactListsApi: {
    list: vi.fn()
  }
}))

vi.mock('@/api/customers', () => ({
  customersApi: {
    list: vi.fn()
  }
}))

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

function template(id: number, name: string): EmailTemplate {
  return {
    id,
    name,
    subject: `${name} subject`,
    body: `${name} body`,
    created_by: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z'
  }
}

function campaign(id: number, name: string, overrides: Partial<EmailCampaign> = {}): EmailCampaign {
  return {
    id,
    name,
    template: null,
    subject: 'Subject',
    body: 'Body',
    audience_type: 'ALL',
    customers: [],
    contact_lists: [],
    status: 'DRAFT',
    scheduled_at: null,
    started_at: null,
    finished_at: null,
    total_recipients: 0,
    skipped: {},
    progress: { pending: 0, in_progress: 0, sent: 0, failed: 0, skipped: 0, cancelled: 0 },
    stalled: false,
    overdue_seconds: null,
    created_by: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

describe('email template store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('fetches templates and tracks pagination', async () => {
    vi.mocked(emailTemplatesApi.list).mockResolvedValue(page([template(1, 'Welcome')]))
    const store = useEmailTemplateStore()

    await store.fetchTemplates({ search: 'welcome' })

    expect(emailTemplatesApi.list).toHaveBeenCalledWith(expect.objectContaining({
      search: 'welcome',
      page: 1,
      page_size: 20
    }))
    expect(store.templates).toHaveLength(1)
    expect(store.pagination.count).toBe(1)
    expect(store.error).toBeNull()
  })

  it('reports list failures readably and keeps the table empty', async () => {
    vi.mocked(emailTemplatesApi.list).mockRejectedValue(apiError('Request failed', { errors: { name: ['Too long.'] } }, 400))
    const store = useEmailTemplateStore()

    await store.fetchTemplates()

    expect(store.templates).toHaveLength(0)
    expect(store.error).toBe('Too long.')
  })

  it('creates, updates and deletes templates, refreshing each time', async () => {
    vi.mocked(emailTemplatesApi.list).mockResolvedValue(page([template(1, 'Welcome')]))
    vi.mocked(emailTemplatesApi.create).mockResolvedValue(template(2, 'Ramadan'))
    vi.mocked(emailTemplatesApi.update).mockResolvedValue(template(1, 'Welcome v2'))
    vi.mocked(emailTemplatesApi.remove).mockResolvedValue(undefined)
    const store = useEmailTemplateStore()

    await store.fetchTemplates()
    const created = await store.createTemplate({ name: 'Ramadan', subject: 'S', body: 'B' })
    expect(created.success).toBe(true)
    expect(emailTemplatesApi.create).toHaveBeenCalledWith({ name: 'Ramadan', subject: 'S', body: 'B' })

    const updated = await store.updateTemplate(1, { name: 'Welcome v2' })
    expect(updated.success).toBe(true)

    const removed = await store.removeTemplate(1)
    expect(removed.success).toBe(true)
    expect(emailTemplatesApi.list).toHaveBeenCalledTimes(4)
  })

  it('previews a template without sending anything', async () => {
    const rendered: EmailTemplatePreview = { subject: 'Hi Rina', body: 'Hello Rina Ahmed' }
    vi.mocked(emailTemplatesApi.preview).mockResolvedValue(rendered)
    const store = useEmailTemplateStore()

    const result = await store.previewTemplate({ subject: 'Hi {{ first_name }}', body: 'Hello {{ full_name }}' })

    expect(result.success).toBe(true)
    expect(result.result).toEqual(rendered)
  })
})

describe('email campaign store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('filters campaigns by status and keeps the filter for paging', async () => {
    vi.mocked(emailCampaignsApi.list).mockResolvedValue(page([campaign(1, 'Eid blast', { status: 'SCHEDULED' })]))
    const store = useEmailCampaignStore()

    await store.fetchCampaigns({ status: 'SCHEDULED' })
    expect(emailCampaignsApi.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'SCHEDULED' }))

    store.setPage(2)
    await Promise.resolve()
    expect(emailCampaignsApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'SCHEDULED', page: 2 }))
  })

  it('creates a draft and surfaces backend field errors', async () => {
    vi.mocked(emailCampaignsApi.list).mockResolvedValue(page([]))
    vi.mocked(emailCampaignsApi.create).mockRejectedValue(
      apiError('Request failed', { errors: { customers: ['Choose at least one customer.'] } }, 400)
    )
    const store = useEmailCampaignStore()

    const result = await store.createCampaign({ name: 'Draft' })

    expect(result.success).toBe(false)
    expect(result.error).toBe('Choose at least one customer.')
  })

  it('previews before sending and reports the recipient breakdown', async () => {
    const preview: EmailCampaignPreview = {
      recipients: 12,
      from_customers: 10,
      from_lists: 2,
      skipped: { OPTED_OUT: 3 },
      skipped_total: 3,
      samples: [{ email: 'a@example.com', subject: 'Hi', body: 'Hello' }],
      warnings: ['One address is missing a name.']
    }
    vi.mocked(emailCampaignsApi.preview).mockResolvedValue(preview)
    const store = useEmailCampaignStore()

    const result = await store.previewCampaign(5)

    expect(emailCampaignsApi.preview).toHaveBeenCalledWith(5)
    expect(result.result?.recipients).toBe(12)
    expect(result.result?.skipped.OPTED_OUT).toBe(3)
  })

  it('sends now or schedules with the backend timestamp', async () => {
    vi.mocked(emailCampaignsApi.list).mockResolvedValue(page([]))
    vi.mocked(emailCampaignsApi.send).mockResolvedValue({
      ...campaign(5, 'Eid blast', { status: 'SCHEDULED' }),
      warnings: ['Quiet hours respected.']
    } as EmailCampaignSendResult)
    const store = useEmailCampaignStore()

    const scheduled = await store.sendCampaign(5, { scheduled_at: '2026-03-01T09:00:00Z' })
    expect(emailCampaignsApi.send).toHaveBeenCalledWith(5, { scheduled_at: '2026-03-01T09:00:00Z' })
    expect(scheduled.result?.warnings).toEqual(['Quiet hours respected.'])

    await store.sendCampaign(5, {})
    expect(emailCampaignsApi.send).toHaveBeenLastCalledWith(5, {})
  })

  it('sends a test to one address and cancels a campaign', async () => {
    vi.mocked(emailCampaignsApi.list).mockResolvedValue(page([]))
    vi.mocked(emailCampaignsApi.testSend).mockResolvedValue({ id: 11, email_type: 'TEST' } as EmailLog)
    vi.mocked(emailCampaignsApi.cancel).mockResolvedValue(campaign(5, 'Eid blast', { status: 'CANCELLED' }))
    const store = useEmailCampaignStore()

    const test = await store.testSendCampaign(5, 'me@example.com')
    expect(emailCampaignsApi.testSend).toHaveBeenCalledWith(5, { email: 'me@example.com' })
    expect(test.success).toBe(true)

    const cancelled = await store.cancelCampaign(5)
    expect(cancelled.result?.status).toBe('CANCELLED')
  })

  it('loads customer and contact-list pickers', async () => {
    vi.mocked(customersApi.list).mockResolvedValue(page([
      { id: 7, full_name: 'Rina Ahmed', email: 'rina@example.com', phone: '', customer_type: 'WEBSITE', created_at: '2026-01-01' } as never
    ]))
    vi.mocked(emailContactListsApi.list).mockResolvedValue(page([
      {
        id: 3,
        name: 'Event sign-up',
        source: 'Fair booth',
        consent_confirmed: true,
        contact_count: 42,
        created_by: 1,
        created_at: '2026-01-01',
        updated_at: '2026-01-01'
      }
    ]))
    const store = useEmailCampaignStore()

    await store.loadCustomerOptions('rina')
    await store.loadContactListOptions()

    expect(store.customerOptions).toEqual([{ value: '7', label: 'Rina Ahmed' }])
    expect(store.contactListOptions).toEqual([{ value: '3', label: 'Event sign-up (42)' }])
  })
})
