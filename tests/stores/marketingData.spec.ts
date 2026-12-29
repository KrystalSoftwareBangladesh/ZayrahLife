import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { emailContactListsApi, emailDoNotMessageApi, emailLogsApi } from '@/api/email'
import { smsLogsApi } from '@/api/sms'
import type {
  EmailContact,
  EmailContactImportReport,
  EmailContactList,
  EmailLog,
  MessageLogSummary,
  PaginatedResponse,
  SmsLog
} from '@/api/types'
import { useEmailContactStore } from '@/stores/admin/emailContactStore'
import { useEmailLogStore } from '@/stores/admin/emailLogStore'
import { useSmsLogStore } from '@/stores/admin/smsLogStore'
import { apiError } from '../helpers'

vi.mock('@/api/email', () => ({
  emailContactListsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
    importPreview: vi.fn(),
    appendPreview: vi.fn(),
    append: vi.fn(),
    contacts: vi.fn(),
    summary: vi.fn()
  },
  emailDoNotMessageApi: {
    list: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
    summary: vi.fn()
  },
  emailLogsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    sendTest: vi.fn(),
    summary: vi.fn()
  },
  emailCampaignsApi: {},
  emailTemplatesApi: {},
  emailUnsubscribeApi: {}
}))

vi.mock('@/api/sms', () => ({
  smsLogsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    sendTest: vi.fn(),
    checkStatus: vi.fn(),
    summary: vi.fn()
  },
  smsContactListsApi: {},
  smsDoNotMessageApi: {},
  smsCampaignsApi: {},
  smsTemplatesApi: {}
}))

function page<T>(results: T[]): PaginatedResponse<T> {
  return { count: results.length, next: null, previous: null, results }
}

function contactList(id: number, name: string): EmailContactList {
  return {
    id,
    name,
    source: 'Fair booth',
    consent_confirmed: true,
    contact_count: 12,
    created_by: 1,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z'
  }
}

function report(toAdd: number): EmailContactImportReport {
  return {
    total_rows: toAdd + 2,
    valid: toAdd + 1,
    to_add: toAdd,
    duplicates_in_file: 1,
    already_in_list: 0,
    do_not_message: 1,
    already_customers: 0,
    invalid: 1,
    invalid_rows: [{ row: 3, value: 'nope', reason: 'Not a valid email address.' }],
    samples: [{ email: 'a@example.com', name: 'A' }]
  }
}

describe('email contact store (lists, imports, do-not-email)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('previews before importing, then creates the list with consent', async () => {
    vi.mocked(emailContactListsApi.list).mockResolvedValue(page([contactList(1, 'Fair')]))
    vi.mocked(emailContactListsApi.importPreview).mockResolvedValue(report(5))
    vi.mocked(emailContactListsApi.create).mockResolvedValue({
      ...contactList(2, 'New list'),
      import: report(5)
    })
    vi.mocked(emailContactListsApi.summary).mockResolvedValue({ lists: 2, contacts: 17 })
    vi.mocked(emailDoNotMessageApi.summary).mockResolvedValue({ blocked: 1, customers_opted_out: 3 })
    const store = useEmailContactStore()

    const preview = await store.previewImport({ text: 'a@example.com' })
    expect(emailContactListsApi.importPreview).toHaveBeenCalledWith({ text: 'a@example.com' })
    expect(preview.result?.to_add).toBe(5)

    const created = await store.createList({
      name: 'New list',
      source: 'Fair booth',
      text: 'a@example.com',
      consent_confirmed: true
    })
    expect(emailContactListsApi.create).toHaveBeenCalledWith({
      name: 'New list',
      source: 'Fair booth',
      text: 'a@example.com',
      consent_confirmed: true
    })
    expect(created.success).toBe(true)
    expect(created.result?.import.to_add).toBe(5)
    expect(store.summary).toEqual({ lists: 2, contacts: 17 })
    expect(store.dnmSummary).toEqual({ blocked: 1, customers_opted_out: 3 })
  })

  it('appends to a list and surfaces backend refusals', async () => {
    vi.mocked(emailContactListsApi.list).mockResolvedValue(page([]))
    vi.mocked(emailContactListsApi.summary).mockResolvedValue({ lists: 0, contacts: 0 })
    vi.mocked(emailDoNotMessageApi.summary).mockResolvedValue({ blocked: 0, customers_opted_out: 0 })
    vi.mocked(emailContactListsApi.append).mockRejectedValue(
      apiError('Request failed', { errors: { consent_confirmed: ['Confirm the contacts consented.'] } }, 400)
    )
    const store = useEmailContactStore()

    const result = await store.appendContacts(1, { text: 'b@example.com', consent_confirmed: true })

    expect(result.success).toBe(false)
    expect(result.error).toBe('Confirm the contacts consented.')
  })

  it('lists a list\'s contacts and pages them', async () => {
    const rows: EmailContact[] = [{ id: 1, email: 'a@example.com', name: 'A' }]
    vi.mocked(emailContactListsApi.contacts).mockResolvedValue(page(rows))
    const store = useEmailContactStore()

    await store.fetchContacts(contactList(1, 'Fair'), { search: 'a', page: 1 })

    expect(emailContactListsApi.contacts).toHaveBeenCalledWith(1, expect.objectContaining({ search: 'a', page: 1 }))
    expect(store.contacts).toHaveLength(1)
    expect(store.activeList?.name).toBe('Fair')
  })

  it('adds and removes do-not-email entries', async () => {
    vi.mocked(emailDoNotMessageApi.list).mockResolvedValue(page([
      { id: 4, email: 'x@example.com', note: 'Asked to stop', created_by: 1, created_at: '2026-01-01T00:00:00Z' }
    ]))
    vi.mocked(emailDoNotMessageApi.create).mockResolvedValue({
      id: 5,
      email: 'y@example.com',
      note: '',
      created_by: 1,
      created_at: '2026-01-02T00:00:00Z'
    })
    vi.mocked(emailDoNotMessageApi.remove).mockResolvedValue(undefined)
    vi.mocked(emailContactListsApi.summary).mockResolvedValue({ lists: 0, contacts: 0 })
    vi.mocked(emailDoNotMessageApi.summary).mockResolvedValue({ blocked: 1, customers_opted_out: 0 })
    const store = useEmailContactStore()

    const added = await store.addDoNotMessage({ email: 'y@example.com' })
    expect(added.success).toBe(true)
    expect(store.doNotMessage).toHaveLength(1)

    const removed = await store.removeDoNotMessage(4)
    expect(removed.success).toBe(true)
    expect(emailDoNotMessageApi.remove).toHaveBeenCalledWith(4)
  })
})

function emailLog(id: number, overrides: Partial<EmailLog> = {}): EmailLog {
  return {
    id,
    email_type: 'CAMPAIGN',
    email_type_label: 'Campaign',
    status: 3,
    status_label: 'Sent',
    recipient: 'a@example.com',
    sender: 'shop@example.com',
    subject: 'Hello',
    provider: 'smtp',
    provider_message_id: 'abc',
    error_message: '',
    sent_at: '2026-01-03T00:00:00Z',
    related_user: null,
    campaign: 7,
    created_at: '2026-01-03T00:00:00Z',
    updated_at: '2026-01-03T00:00:00Z',
    ...overrides
  }
}

function summary(overrides: Partial<MessageLogSummary> = {}): MessageLogSummary {
  return {
    period: '7d',
    total: 10,
    pending: 1,
    processing: 1,
    in_progress: 2,
    sent: 8,
    failed: 0,
    failure_rate: 0,
    ...overrides
  }
}

describe('email log store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('filters the log and sends the same filters (minus status) to the summary', async () => {
    vi.mocked(emailLogsApi.list).mockResolvedValue(page([emailLog(1)]))
    vi.mocked(emailLogsApi.summary).mockResolvedValue(summary())
    const store = useEmailLogStore()

    await store.fetchLogs({ campaign: 7, email_type: 'CAMPAIGN', status: [3] })
    expect(emailLogsApi.list).toHaveBeenCalledWith(expect.objectContaining({
      campaign: 7,
      email_type: 'CAMPAIGN',
      status: [3],
      page: 1
    }))

    await store.fetchSummary('30d')
    expect(emailLogsApi.summary).toHaveBeenCalledWith({
      period: '30d',
      email_type: 'CAMPAIGN',
      provider: undefined,
      search: undefined
    })
  })

  it('queues a test email and refreshes the log', async () => {
    vi.mocked(emailLogsApi.list).mockResolvedValue(page([emailLog(9, { email_type: 'TEST', email_type_label: 'Test' })]))
    vi.mocked(emailLogsApi.summary).mockResolvedValue(summary())
    vi.mocked(emailLogsApi.sendTest).mockResolvedValue(emailLog(9, { email_type: 'TEST' }))
    const store = useEmailLogStore()

    const result = await store.sendTest({ recipient: 'me@example.com', subject: 'Test' })

    expect(emailLogsApi.sendTest).toHaveBeenCalledWith({ recipient: 'me@example.com', subject: 'Test' })
    expect(result.success).toBe(true)
    expect(store.logs[0].email_type).toBe('TEST')
  })
})

describe('sms log store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('refreshes one row from the delivery-status check', async () => {
    const pending: SmsLog = {
      id: 3,
      sms_type: 'CAMPAIGN',
      status: 3,
      status_label: 'Sent',
      recipient: '01711111111',
      message: 'Hi',
      sender_type: 'MASKED',
      provider: 'gateway',
      provider_message_id: 'x',
      provider_status: '200',
      provider_response: { code: 200 },
      delivery_report: null,
      delivery_checked_at: null,
      error_message: '',
      sent_at: '2026-01-03T00:00:00Z',
      related_user: null,
      campaign: 2,
      created_by: null,
      created_by_name: '',
      created_at: '2026-01-03T00:00:00Z',
      updated_at: '2026-01-03T00:00:00Z'
    }
    vi.mocked(smsLogsApi.list).mockResolvedValue(page([pending]))
    vi.mocked(smsLogsApi.summary).mockResolvedValue(summary())
    vi.mocked(smsLogsApi.checkStatus).mockResolvedValue({
      ...pending,
      delivery_report: { status: 'DELIVERED' },
      delivery_checked_at: '2026-01-04T00:00:00Z'
    })
    const store = useSmsLogStore()

    await store.fetchLogs()
    const result = await store.checkStatus(3)

    expect(smsLogsApi.checkStatus).toHaveBeenCalledWith(3)
    expect(result.success).toBe(true)
    expect(store.logs[0].delivery_checked_at).toBe('2026-01-04T00:00:00Z')
  })
})
