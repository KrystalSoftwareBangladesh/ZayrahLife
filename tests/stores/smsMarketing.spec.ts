import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { smsCampaignsApi, smsContactListsApi, smsTemplatesApi } from '@/api/sms'
import type {
  PaginatedResponse,
  SmsCampaign,
  SmsCampaignPreview,
  SmsLog,
  SmsTemplate,
  SmsTemplatePreview
} from '@/api/types'
import { useSmsCampaignStore } from '@/stores/admin/smsCampaignStore'
import { useSmsTemplateStore } from '@/stores/admin/smsTemplateStore'
import { apiError } from '../helpers'

vi.mock('@/api/sms', () => ({
  smsTemplatesApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    preview: vi.fn()
  },
  smsCampaignsApi: {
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
  smsContactListsApi: {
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

function template(id: number, name: string): SmsTemplate {
  return {
    id,
    name,
    body: `${name} message`,
    size: { characters: 20, encoding: 'GSM-7', parts: 1 },
    created_by: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z'
  }
}

function campaign(id: number, name: string, overrides: Partial<SmsCampaign> = {}): SmsCampaign {
  return {
    id,
    name,
    template: null,
    message: 'Hello',
    sender_type: 'MASKED',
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
    size: { characters: 5, encoding: 'GSM-7', parts: 1 },
    stalled: false,
    overdue_seconds: null,
    created_by: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides
  }
}

describe('sms template store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('fetches templates and previews a body with its size', async () => {
    vi.mocked(smsTemplatesApi.list).mockResolvedValue(page([template(1, 'Offer')]))
    const preview: SmsTemplatePreview = { message: 'Hi Rina', characters: 7, encoding: 'GSM-7', parts: 1 }
    vi.mocked(smsTemplatesApi.preview).mockResolvedValue(preview)
    const store = useSmsTemplateStore()

    await store.fetchTemplates()
    expect(store.templates).toHaveLength(1)

    const rendered = await store.previewTemplate({ body: 'Hi {{ first_name }}' })
    expect(smsTemplatesApi.preview).toHaveBeenCalledWith({ body: 'Hi {{ first_name }}' })
    expect(rendered.result?.parts).toBe(1)
  })

  it('creates and updates templates and surfaces backend errors', async () => {
    vi.mocked(smsTemplatesApi.list).mockResolvedValue(page([]))
    vi.mocked(smsTemplatesApi.create).mockRejectedValue(apiError('Request failed', { detail: 'A template with this name already exists.' }, 400))
    vi.mocked(smsTemplatesApi.update).mockResolvedValue(template(1, 'Offer v2'))
    const store = useSmsTemplateStore()

    const created = await store.createTemplate({ name: 'Offer', body: 'Hi' })
    expect(created.success).toBe(false)
    expect(created.error).toBe('A template with this name already exists.')

    const updated = await store.updateTemplate(1, { name: 'Offer v2' })
    expect(updated.success).toBe(true)
  })
})

describe('sms campaign store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('creates a campaign with the sender type and filters by status', async () => {
    vi.mocked(smsCampaignsApi.list).mockResolvedValue(page([campaign(1, 'Eid SMS', { sender_type: 'NON_MASKED' })]))
    vi.mocked(smsCampaignsApi.create).mockResolvedValue(campaign(2, 'Eid SMS', { sender_type: 'NON_MASKED' }))
    const store = useSmsCampaignStore()

    await store.fetchCampaigns({ status: 'DRAFT' })
    expect(smsCampaignsApi.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'DRAFT' }))

    const created = await store.createCampaign({ name: 'Eid SMS', message: 'Hi', sender_type: 'NON_MASKED' })
    expect(smsCampaignsApi.create).toHaveBeenCalledWith({ name: 'Eid SMS', message: 'Hi', sender_type: 'NON_MASKED' })
    expect(created.success).toBe(true)
  })

  it('previews with the SMS part count and skipped reasons', async () => {
    const preview: SmsCampaignPreview = {
      recipients: 8,
      from_customers: 8,
      from_lists: 0,
      skipped: { NO_PHONE: 1, INVALID_PHONE: 2 },
      skipped_total: 3,
      total_parts: 16,
      samples: [{ phone: '01711111111', message: 'Hi', characters: 2, encoding: 'GSM-7', parts: 1 }],
      warnings: ['The message uses Unicode and costs more per part.']
    }
    vi.mocked(smsCampaignsApi.preview).mockResolvedValue(preview)
    const store = useSmsCampaignStore()

    const result = await store.previewCampaign(4)

    expect(result.result?.total_parts).toBe(16)
    expect(result.result?.skipped.INVALID_PHONE).toBe(2)
  })

  it('sends scheduled, tests to one number and cancels', async () => {
    vi.mocked(smsCampaignsApi.list).mockResolvedValue(page([]))
    vi.mocked(smsCampaignsApi.send).mockResolvedValue(campaign(4, 'Eid SMS', { status: 'SCHEDULED' }))
    vi.mocked(smsCampaignsApi.testSend).mockResolvedValue({ id: 12, sms_type: 'TEST' } as SmsLog)
    vi.mocked(smsCampaignsApi.cancel).mockResolvedValue(campaign(4, 'Eid SMS', { status: 'CANCELLED' }))
    const store = useSmsCampaignStore()

    await store.sendCampaign(4, { scheduled_at: '2026-03-01T09:00:00Z' })
    expect(smsCampaignsApi.send).toHaveBeenCalledWith(4, { scheduled_at: '2026-03-01T09:00:00Z' })

    const test = await store.testSendCampaign(4, '01711111111')
    expect(smsCampaignsApi.testSend).toHaveBeenCalledWith(4, { phone: '01711111111' })
    expect(test.success).toBe(true)

    const cancelled = await store.cancelCampaign(4)
    expect(cancelled.result?.status).toBe('CANCELLED')
  })

  it('loads contact-list pickers and falls back to empty on failure', async () => {
    vi.mocked(smsContactListsApi.list).mockResolvedValue(page([
      {
        id: 9,
        name: 'Walk-in numbers',
        source: 'Shop counter',
        consent_confirmed: true,
        contact_count: 3,
        created_by: 1,
        created_at: '2026-01-01',
        updated_at: '2026-01-01'
      }
    ]))
    const store = useSmsCampaignStore()

    await store.loadContactListOptions()
    expect(store.contactListOptions).toEqual([{ value: '9', label: 'Walk-in numbers (3)' }])

    vi.mocked(smsContactListsApi.list).mockRejectedValue(apiError('Request failed', undefined, 500))
    await store.loadContactListOptions()
    expect(store.contactListOptions).toEqual([])
  })
})
