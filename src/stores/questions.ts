import { defineStore } from 'pinia'
import { ref } from 'vue'
import { questionsApi } from '@/api/questions'
import { useAuthStore } from '@/stores/auth'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ProductQuestion,
  ProductQuestionCreateRequest
} from '@/api/types'

const PAGE_SIZE = 10

export const useQuestionStore = defineStore('questions', () => {
  const questions = ref<ProductQuestion[]>([])
  const total = ref(0)
  const page = ref(1)
  const loading = ref(false)
  const submitting = ref(false)
  const error = ref<string | null>(null)
  const submitMessage = ref<string | null>(null)

  const isGuest = () => !useAuthStore().isAuthenticated

  const hasMore = () => questions.value.length < total.value

  /** Loads published questions plus the asker's own pending ones. */
  async function load(productId: number | string): Promise<void> {
    loading.value = true
    error.value = null
    page.value = 1

    try {
      const response = await questionsApi.list(productId, { page: 1, page_size: PAGE_SIZE })
      questions.value = response.results ?? []
      total.value = response.count ?? questions.value.length
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load questions')
    } finally {
      loading.value = false
    }
  }

  async function loadMore(productId: number | string): Promise<void> {
    if (loading.value || !hasMore()) return

    loading.value = true
    try {
      const nextPage = page.value + 1
      const response = await questionsApi.list(productId, { page: nextPage, page_size: PAGE_SIZE })
      questions.value = [...questions.value, ...(response.results ?? [])]
      total.value = response.count ?? questions.value.length
      page.value = nextPage
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load more questions')
    } finally {
      loading.value = false
    }
  }

  /**
   * Asks a question. It is created Pending and public only once staff answer
   * it; guests must leave a contact (the backend rate limits asks).
   */
  async function ask(
    productId: number | string,
    payload: ProductQuestionCreateRequest
  ): Promise<{ success: boolean; error?: string }> {
    submitting.value = true
    error.value = null
    submitMessage.value = null

    try {
      const created = await questionsApi.ask(productId, payload)
      submitMessage.value = 'Your question has been submitted and will appear once it is answered.'
      if (created && typeof created.id === 'number') {
        questions.value = [created, ...questions.value]
        total.value += 1
      } else {
        await load(productId)
      }
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to submit the question')
      error.value = message
      return { success: false, error: message }
    } finally {
      submitting.value = false
    }
  }

  function reset(): void {
    questions.value = []
    total.value = 0
    page.value = 1
    error.value = null
    submitMessage.value = null
  }

  return {
    questions,
    total,
    loading,
    submitting,
    error,
    submitMessage,
    isGuest,
    hasMore,
    load,
    loadMore,
    ask,
    reset
  }
})
