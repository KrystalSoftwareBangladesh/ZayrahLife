import { defineStore } from 'pinia'
import { ref } from 'vue'
import { emailContactListsApi, emailDoNotMessageApi } from '@/api/email'
import { formatApiError } from '@/utils/apiErrors'
import type {
  EmailContact,
  EmailContactImportPreviewRequest,
  EmailContactImportReport,
  EmailContactImportRequest,
  EmailContactList,
  EmailContactListCreateRequest,
  EmailContactListCreateResult,
  EmailContactListSummary,
  EmailDoNotMessage,
  EmailDoNotMessageRequest,
  MessageDoNotMessageSummary
} from '@/api/types'

export interface EmailContactActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** The email marketing data: imported contact lists and the do-not-email list. */
export const useEmailContactStore = defineStore('emailContacts', () => {
  const lists = ref<EmailContactList[]>([])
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
  const contacts = ref<EmailContact[]>([])
  const contactsLoading = ref(false)
  const contactsError = ref<string | null>(null)
  const contactsPagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const activeList = ref<EmailContactList | null>(null)

  const doNotMessage = ref<EmailDoNotMessage[]>([])
  const dnmLoading = ref(false)
  const dnmError = ref<string | null>(null)

  const summary = ref<EmailContactListSummary | null>(null)
  const dnmSummary = ref<MessageDoNotMessageSummary | null>(null)

  async function fetchLists(params: { page?: number; search?: string } = {}): Promise<void> {
    listsLoading.value = true
    listsError.value = null
    listFilters.value = { ...listFilters.value, ...params }

    try {
      const merged = listFilters.value
      const response = await emailContactListsApi.list({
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

  async function fetchContacts(list: EmailContactList, params: { page?: number; search?: string } = {}): Promise<void> {
    activeList.value = list
    contactsLoading.value = true
    contactsError.value = null

    try {
      const response = await emailContactListsApi.contacts(list.id, {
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

  /** What importing these addresses would do; saves nothing. */
  async function previewImport(data: EmailContactImportPreviewRequest): Promise<EmailContactActionResult<EmailContactImportReport>> {
    try {
      return { success: true, result: await emailContactListsApi.importPreview(data) }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to preview the import') }
    }
  }

  /** The same preview for adding to one list. */
  async function previewAppend(id: number, data: EmailContactImportPreviewRequest): Promise<EmailContactActionResult<EmailContactImportReport>> {
    try {
      return { success: true, result: await emailContactListsApi.appendPreview(id, data) }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to preview the import') }
    }
  }

  /** Creates a list and imports its first addresses in one call. */
  async function createList(data: EmailContactListCreateRequest): Promise<EmailContactActionResult<EmailContactListCreateResult>> {
    listsError.value = null
    try {
      const created = await emailContactListsApi.create(data)
      await fetchLists({ page: listPagination.value.page })
      await fetchSummaries()
      return { success: true, result: created }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the contact list')
      listsError.value = message
      return { success: false, error: message }
    }
  }

  /** Appends addresses to a list (needs `consent_confirmed: true`). */
  async function appendContacts(id: number, data: EmailContactImportRequest): Promise<EmailContactActionResult<EmailContactImportReport>> {
    try {
      const report = await emailContactListsApi.append(id, data)
      await fetchLists({ page: listPagination.value.page })
      await fetchSummaries()
      return { success: true, result: report }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to import the addresses') }
    }
  }

  async function removeList(id: number): Promise<EmailContactActionResult<void>> {
    try {
      await emailContactListsApi.remove(id)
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
      const response = await emailDoNotMessageApi.list({ ...params, page_size: 50 })
      doNotMessage.value = response.results ?? []
    } catch (err) {
      dnmError.value = formatApiError(err, 'Failed to fetch the do-not-email list')
      doNotMessage.value = []
    } finally {
      dnmLoading.value = false
    }
  }

  async function addDoNotMessage(data: EmailDoNotMessageRequest): Promise<EmailContactActionResult<EmailDoNotMessage>> {
    dnmError.value = null
    try {
      const entry = await emailDoNotMessageApi.create(data)
      await fetchDoNotMessage()
      await fetchSummaries()
      return { success: true, result: entry }
    } catch (err) {
      const message = formatApiError(err, 'Failed to add the address')
      dnmError.value = message
      return { success: false, error: message }
    }
  }

  async function removeDoNotMessage(id: number): Promise<EmailContactActionResult<void>> {
    try {
      await emailDoNotMessageApi.remove(id)
      await fetchDoNotMessage()
      await fetchSummaries()
      return { success: true }
    } catch (err) {
      return { success: false, error: formatApiError(err, 'Failed to remove the address') }
    }
  }

  /** Summary cards for the lists and the do-not-email list. */
  async function fetchSummaries(): Promise<void> {
    try {
      summary.value = await emailContactListsApi.summary()
    } catch {
      summary.value = null
    }
    try {
      dnmSummary.value = await emailDoNotMessageApi.summary()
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
