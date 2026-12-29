<script setup lang="ts">
import { ref, onMounted } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { productsApi } from '@/api/products'
import { useAdminQuestionStore } from '@/stores/admin/questionStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { AdminProductQuestion, ProductList } from '@/api/types'

const questionStore = useAdminQuestionStore()
// Permission seam (issue #123): answer/publish/hide share change_productquestion.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const statusFilter = ref('')
const sourceFilter = ref('')
const searchTimeout = ref<number | null>(null)

const productOptions = ref<Array<{ value: number; label: string }>>([])

const showAnswerModal = ref(false)
const selectedQuestion = ref<AdminProductQuestion | null>(null)
const answerText = ref('')
const actionError = ref('')

const showFaqModal = ref(false)
const faqForm = ref({ product: '' as string | number, question: '', answer: '' })
const faqError = ref('')

const confirmAction = ref<{ type: 'delete' | 'publish' | 'hide'; question: AdminProductQuestion } | null>(null)

const statusOptions = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'HIDDEN', label: 'Hidden' }
]

const sourceOptions = [
  { value: 'CUSTOMER', label: 'Customer' },
  { value: 'STAFF', label: 'Staff' }
]

const columns = [
  { key: 'product', label: 'Product', width: '160px' },
  { key: 'question', label: 'Question / Answer' },
  { key: 'asker', label: 'Asked By', width: '170px' },
  { key: 'source', label: 'Source', width: '90px' },
  { key: 'status', label: 'Status', width: '100px' },
  { key: 'actions', label: 'Actions', width: '230px' }
]

onMounted(() => {
  void questionStore.fetchQuestions()
  void loadProductOptions()
})

/** Loads the products for the FAQ picker (paged, capped). */
const loadProductOptions = async () => {
  const options: Array<{ value: number; label: string }> = []
  try {
    for (let page = 1; page <= 10; page += 1) {
      const response: { results: ProductList[]; next?: string | null } = await productsApi.list({ page, page_size: 100 })
      response.results.forEach((product) => options.push({ value: product.id, label: product.name }))
      if (!response.next) break
    }
  } catch {
    // The picker stays empty; the FAQ form shows a hint.
  }
  productOptions.value = options
}

const applyFilters = () => {
  void questionStore.fetchQuestions({
    search: searchQuery.value.trim() || undefined,
    status: (statusFilter.value || undefined) as 'PENDING' | 'PUBLISHED' | 'HIDDEN' | undefined,
    source: (sourceFilter.value || undefined) as 'CUSTOMER' | 'STAFF' | undefined,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || statusFilter.value || sourceFilter.value)

const clearFilters = () => {
  searchQuery.value = ''
  statusFilter.value = ''
  sourceFilter.value = ''
  applyFilters()
}

const openAnswerModal = (question: AdminProductQuestion, event?: Event) => {
  event?.stopPropagation()
  selectedQuestion.value = question
  answerText.value = question.answer || ''
  actionError.value = ''
  showAnswerModal.value = true
}

const submitAnswer = async () => {
  if (!selectedQuestion.value) return
  if (!answerText.value.trim()) {
    actionError.value = 'An answer is required.'
    return
  }

  const result = await questionStore.answerQuestion(selectedQuestion.value.id, answerText.value.trim())
  if (result.success) {
    showAnswerModal.value = false
    selectedQuestion.value = null
  } else {
    actionError.value = result.error || 'Failed to save the answer'
  }
}

const requestAction = (type: 'delete' | 'publish' | 'hide', question: AdminProductQuestion, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmAction.value = { type, question }
}

const runAction = async () => {
  if (!confirmAction.value) return
  const { type, question } = confirmAction.value

  const result = type === 'delete'
    ? await questionStore.deleteQuestion(question.id)
    : type === 'publish'
      ? await questionStore.publishQuestion(question.id)
      : await questionStore.hideQuestion(question.id)

  confirmAction.value = null
  if (!result.success) {
    actionError.value = result.error || 'Action failed'
  }
}

const openFaqModal = () => {
  faqForm.value = { product: '', question: '', answer: '' }
  faqError.value = ''
  showFaqModal.value = true
}

const submitFaq = async () => {
  faqError.value = ''
  if (!faqForm.value.product) {
    faqError.value = 'Please choose a product.'
    return
  }
  if (!faqForm.value.question.trim() || !faqForm.value.answer.trim()) {
    faqError.value = 'A question and an answer are required.'
    return
  }

  const result = await questionStore.createFaq({
    product: Number(faqForm.value.product),
    question: faqForm.value.question.trim(),
    answer: faqForm.value.answer.trim()
  })

  if (result.success) {
    showFaqModal.value = false
  } else {
    faqError.value = result.error || 'Failed to create the FAQ'
  }
}

const formatDate = (value?: string | null) => {
  return value ? new Date(value).toLocaleDateString() : '-'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Product Questions</h1>
        <p class="text-gray-500 mt-1">Answer customer questions and manage FAQs</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addProductQuestion)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openFaqModal"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Add FAQ
      </button>
    </div>

    <div v-if="questionStore.error" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ questionStore.error }}
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search questions..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            v-model="statusFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in statusOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Source</label>
          <select
            v-model="sourceFilter"
            class="w-36 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option v-for="option in sourceOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <button
          v-if="hasFilters()"
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="clearFilters"
        >
          Clear
        </button>
        <div class="text-sm text-gray-500 ml-auto">
          {{ questionStore.pagination.count }} questions
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="questionStore.questions"
      :loading="questionStore.loading"
      @row-click="can(ADMIN_PERMISSIONS.changeProductQuestion) && openAnswerModal($event)"
    >
      <template #product="{ row }">
        <span class="font-medium">{{ row.product?.name || '-' }}</span>
      </template>
      <template #question="{ row }">
        <div class="max-w-lg">
          <p class="font-medium text-gray-900 truncate">{{ row.question }}</p>
          <p v-if="row.answer" class="text-xs text-gray-500 truncate">{{ row.answer }}</p>
          <p v-else class="text-xs text-gray-400 italic">No answer yet</p>
        </div>
      </template>
      <template #asker="{ row }">
        <div>
          <p class="font-medium">{{ row.asker_name || row.asked_by?.full_name || 'Customer' }}</p>
          <p v-if="row.contact_email" class="text-xs text-gray-500">{{ row.contact_email }}</p>
          <p v-if="row.contact_phone" class="text-xs text-gray-500">{{ row.contact_phone }}</p>
        </div>
      </template>
      <template #source="{ value }">
        <span class="text-sm">{{ value === 'STAFF' ? 'Staff' : 'Customer' }}</span>
      </template>
      <template #status="{ row }">
        <StatusBadge :status="row.status" size="sm" />
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeProductQuestion)"
            class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openAnswerModal(row)"
          >
            {{ row.answer ? 'Edit Answer' : 'Answer' }}
          </button>
          <button
            v-if="row.status !== 'PUBLISHED' && row.answer && can(ADMIN_PERMISSIONS.changeProductQuestion)"
            class="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
            @click="requestAction('publish', row)"
          >
            Publish
          </button>
          <button
            v-if="row.status === 'PUBLISHED' && can(ADMIN_PERMISSIONS.changeProductQuestion)"
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="requestAction('hide', row)"
          >
            Hide
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteProductQuestion)"
            class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestAction('delete', row)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="questionStore.pagination.count > questionStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!questionStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="questionStore.setPage(questionStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ questionStore.pagination.page }} of {{ Math.ceil(questionStore.pagination.count / questionStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!questionStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="questionStore.setPage(questionStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <FormModal
      :show="showAnswerModal"
      :title="selectedQuestion?.answer ? 'Edit Answer' : 'Answer Question'"
      size="lg"
      @close="showAnswerModal = false"
      @submit="submitAnswer"
    >
      <div v-if="selectedQuestion" class="space-y-4">
        <div class="p-4 bg-gray-50 rounded-lg">
          <p class="font-medium text-gray-900">{{ selectedQuestion.question }}</p>
          <p class="text-sm text-gray-500 mt-1">
            Asked by {{ selectedQuestion.asker_name || selectedQuestion.asked_by?.full_name || 'Customer' }}
            <template v-if="selectedQuestion.contact_email"> · {{ selectedQuestion.contact_email }}</template>
            <template v-if="selectedQuestion.contact_phone"> · {{ selectedQuestion.contact_phone }}</template>
            · {{ formatDate(selectedQuestion.created_at) }}
          </p>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Answer</label>
          <textarea
            v-model="answerText"
            rows="5"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p class="text-xs text-gray-500 mt-1">
            Saving the answer also publishes the question on the product page.
          </p>
        </div>

        <p v-if="actionError" class="text-sm text-red-600">{{ actionError }}</p>
      </div>

      <template #actions>
        <button
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showAnswerModal = false"
        >
          Cancel
        </button>
        <button
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
          @click="submitAnswer"
        >
          Save Answer & Publish
        </button>
      </template>
    </FormModal>

    <FormModal
      :show="showFaqModal"
      title="Add Staff FAQ"
      size="lg"
      @close="showFaqModal = false"
      @submit="submitFaq"
    >
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Product</label>
          <select
            v-model="faqForm.product"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="" disabled>Select a product</option>
            <option v-for="option in productOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <p v-if="productOptions.length === 0" class="text-xs text-gray-500 mt-1">
            Loading products… none available yet?
          </p>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Question</label>
          <textarea
            v-model="faqForm.question"
            rows="2"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Answer</label>
          <textarea
            v-model="faqForm.answer"
            rows="4"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p class="text-xs text-gray-500 mt-1">The FAQ is published on the product page at once.</p>
        </div>

        <p v-if="faqError" class="text-sm text-red-600">{{ faqError }}</p>
      </div>

      <template #actions>
        <button
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showFaqModal = false"
        >
          Cancel
        </button>
        <button
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
          @click="submitFaq"
        >
          Create FAQ
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!confirmAction"
      :title="confirmAction?.type === 'delete'
        ? 'Delete Question'
        : confirmAction?.type === 'publish'
          ? 'Publish Question'
          : 'Hide Question'"
      :message="confirmAction?.type === 'delete'
        ? 'Delete this question? It is removed from the storefront (soft delete).'
        : confirmAction?.type === 'publish'
          ? 'Publish this question on the product page?'
          : 'Hide this question from the product page?'"
      :confirm-text="confirmAction?.type === 'delete' ? 'Delete' : confirmAction?.type === 'publish' ? 'Publish' : 'Hide'"
      :variant="confirmAction?.type === 'delete' ? 'danger' : 'primary'"
      @confirm="runAction"
      @cancel="confirmAction = null"
    />
  </div>
</template>
