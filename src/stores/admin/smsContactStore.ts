import { defineStore } from 'pinia'
import { ref } from 'vue'
import { smsContactListsApi, smsDoNotMessageApi } from '@/api/sms'
import { formatApiError } from '@/utils/apiErrors'
import type {
  MessageDoNotMessageSummary,
  SmsContact,
  SmsContactAppendRequest,
  SmsContactImportPreviewRequest,
  SmsContactImportReport,
  SmsContactList,
  SmsContactListCreateRequest,
  SmsContactListCreateResult,
  SmsContactListSummary,
  SmsDoNotMessage,
  SmsDoNotMessageRequest
} from '@/api/types'

export interface SmsContactActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** The SMS marketing data: imported contact lists and the do-not-message list. */
export const useSmsContactStore = defineStore('smsContacts', () => {
  const lists = ref<SmsContactList[]>([])
  const listsLoading = ref(false)
  const listsError = ref<string | null>(null)
  const listPagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const listFilters = ref<{ page?: number; search?: string }>({})

  /** Contact rows of the list being inspected. */
  const contacts = ref<SmsContact[]>([])
  const contactsLoading = ref(false)
  const contactsError = ref<string | null>(null)
  const contactsPagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const activeList = ref<SmsContactList | null>(null)

  const doNotMessage = ref<SmsDoNotMessage[]>([])
  const dnmLoading = ref(false)
  const dnmError = ref<string | null>(null)

  const summary = ref<SmsContactListSummary | null>(null)
  const dnmSummary = ref<MessageDoNotMessageSummary | null>(null)

  async function fetchLists(params: { page?: number; search?: string } = {}): Promise<void> {
    listsLoading.value = true
    listsError.value = null
    listFilters.value = { ...listFilters.value, ...params }

    try {
      const merged = listFilters.value
      const response = await smsContactListsApi.list({
        ...merged,
        page: merged.page || listPagination.value.page,
        page_size: listPagination.value.pageSize
      })
      lists.value = response.results ?? []
      listPagination.value = {
        count: response.count ?? lists.value.length,
        page: merged.page || listPagination.value.page,
        pageSize: listPagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      listsError.value = formatApiError(err, 'Failed to fetch contact lists')
      lists.value = []
    } finally {
      listsLoading.value = false
    }
  }

  function setListPage(page: number): void {
    void fetchLists({ page })
  }

  async function fetchContacts(list: SmsContactList, params: { page?: number; search?: string } = {}): Promise<void> {
    activeList.value = list
    contactsLoading.value = true
    contactsError.value = null

    try {
      const response = await smsContactListsApi.contacts(list.id, {
        ...params,
        page: params.page || contactsPagination.value.page,
        page_size: contactsPagination.value.pageSize
      })
      contacts.value = response.results ?? []
      contactsPagination.value = {
        count: response.count ?? contacts.value.length,
        page: params.page || contactsPagination.value.page,
        pageSize: contactsPagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      contactsError.value = formatApiError(err, 'Failed to fetch the list contacts')
      contacts.value = []
    } finally {
      contactsLoading.value = false
    }
  }

  function setContactsPage(page: number): void {
    if (activeList.value) void fetchContacts(activeList.value, { page })
  }

  /** What importing these numbers would do; saves nothing. */
  async function previewImport(data: SmsContactImportPreviewRequest): Promise<SmsContactActionResult<SmsContactImportReport>> {
    try {
      return { success: true, result: await smsContactListsApi.importPreview(data) }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to preview the import') }
    }
  }

  /** The same preview for adding to one list. */
  async function previewAppend(id: number, data: SmsContactImportPreviewRequest): Promise<SmsContactActionResult<SmsContactImportReport>> {
    try {
      return { success: true, result: await smsContactListsApi.appendPreview(id, data) }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to preview the import') }
    }
  }

  /** Creates a list and imports its first numbers in one call. */
  async function createList(data: SmsContactListCreateRequest): Promise<SmsContactActionResult<SmsContactListCreateResult>> {
    listsError.value = null
    try {
      const created = await smsContactListsApi.create(data)
      await fetchLists({ page: listPagination.value.page })
      await fetchSummaries()
      return { success: true, result: created }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the contact list')
      listsError.value = message
      return { success: false, error: message }
    }
  }

  /** Appends numbers to a list (needs `consent_confirmed: true`). */
  async function appendContacts(id: number, data: SmsContactAppendRequest): Promise<SmsContactActionResult<SmsContactImportReport>> {
    try {
      const report = await smsContactListsApi.append(id, data)
      await fetchLists({ page: listPagination.value.page })
      await fetchSummaries()
      return { success: true, result: report }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to import the numbers') }
    }
  }

  async function removeList(id: number): Promise<SmsContactActionResult<void>> {
    try {
      await smsContactListsApi.remove(id)
      await fetchLists({ page: listPagination.value.page })
      await fetchSummaries()
      return { success: true }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to delete the contact list') }
    }
  }

  async function fetchDoNotMessage(params: { page?: number; search?: string } = {}): Promise<void> {
    dnmLoading.value = true
    dnmError.value = null
    try {
      const response = await smsDoNotMessageApi.list({ ...params, page_size: 50 })
      doNotMessage.value = response.results ?? []
    } catch (err) {
      dnmError.value = formatApiError(err, 'Failed to fetch the do-not-message list')
      doNotMessage.value = []
    } finally {
      dnmLoading.value = false
    }
  }

  async function addDoNotMessage(data: SmsDoNotMessageRequest): Promise<SmsContactActionResult<SmsDoNotMessage>> {
    dnmError.value = null
    try {
      const entry = await smsDoNotMessageApi.create(data)
      await fetchDoNotMessage()
      await fetchSummaries()
      return { success: true, result: entry }
    } catch (err) {
      const message = formatApiError(err, 'Failed to add the number')
      dnmError.value = message
      return { success: false, error: message }
    }
  }

  async function removeDoNotMessage(id: number): Promise<SmsContactActionResult<void>> {
    try {
      await smsDoNotMessageApi.remove(id)
      await fetchDoNotMessage()
      await fetchSummaries()
      return { success: true }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to remove the number') }
    }
  }

  /** Summary cards for the lists and the do-not-message list. */
  async function fetchSummaries(): Promise<void> {
    try {
      summary.value = await smsContactListsApi.summary()
    } catch {
      summary.value = null
    }
    try {
      dnmSummary.value = await smsDoNotMessageApi.summary()
    } catch {
      dnmSummary.value = null
    }
  }

  return {
    lists,
    listsLoading,
    listsError,
    listPagination,
    contacts,
    contactsLoading,
    contactsError,
    contactsPagination,
    activeList,
    doNotMessage,
    dnmLoading,
    dnmError,
    summary,
    dnmSummary,
    fetchLists,
    setListPage,
    fetchContacts,
    setContactsPage,
    previewImport,
    previewAppend,
    createList,
    appendContacts,
    removeList,
    fetchDoNotMessage,
    addDoNotMessage,
    removeDoNotMessage,
    fetchSummaries
  }
})
