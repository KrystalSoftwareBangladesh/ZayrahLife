import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { questionsApi } from '@/api/questions'
import { formatApiError } from '@/utils/apiErrors'
import type {
  AdminProductQuestion,
  AdminProductQuestionCreateRequest,
  AdminProductQuestionListParams
} from '@/api/types'

export const useAdminQuestionStore = defineStore('adminQuestions', () => {
  const questions = ref<AdminProductQuestion[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pagination = ref({
    count: 0,
    page: 1,
    pageSize: 20,
    hasNext: false,
    hasPrevious: false
  })
  const filters = ref<AdminProductQuestionListParams>({})

  const totalQuestions = computed(() => pagination.value.count)

  async function fetchQuestions(params: AdminProductQuestionListParams = {}): Promise<void> {
    loading.value = true
    error.value = null
    filters.value = { ...filters.value, ...params }

    try {
      const merged = filters.value
      const response = await questionsApi.listAll({
        ...merged,
        page: merged.page || pagination.value.page,
        page_size: merged.page_size || pagination.value.pageSize
      })

      questions.value = response.results ?? []
      pagination.value = {
        count: response.count ?? questions.value.length,
        page: merged.page || pagination.value.page,
        pageSize: merged.page_size || pagination.value.pageSize,
        hasNext: !!response.next,
        hasPrevious: !!response.previous
      }
    } catch (err) {
      error.value = formatApiError(err, 'Failed to fetch questions')
      questions.value = []
    } finally {
      loading.value = false
    }
  }

  function setPage(page: number): void {
    void fetchQuestions({ page })
  }

  async function refresh(): Promise<void> {
    await fetchQuestions({ page: pagination.value.page })
  }

  /** Saves the answer and publishes the question. */
  async function answerQuestion(id: number, answer: string): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await questionsApi.answer(id, answer)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the answer')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function publishQuestion(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await questionsApi.publish(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to publish the question')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function hideQuestion(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await questionsApi.hide(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to hide the question')
      error.value = message
      return { success: false, error: message }
    }
  }

  async function deleteQuestion(id: number): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await questionsApi.remove(id)
      await refresh()
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the question')
      error.value = message
      return { success: false, error: message }
    }
  }

  /** Creates a staff FAQ; it is published at once. */
  async function createFaq(
    data: AdminProductQuestionCreateRequest
  ): Promise<{ success: boolean; error?: string }> {
    error.value = null
    try {
      await questionsApi.createFaq(data)
      await fetchQuestions({ page: 1 })
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to create the FAQ')
      error.value = message
      return { success: false, error: message }
    }
  }

  return {
    questions,
    loading,
    error,
    pagination,
    totalQuestions,
    fetchQuestions,
    setPage,
    answerQuestion,
    publishQuestion,
    hideQuestion,
    deleteQuestion,
    createFaq
  }
})
