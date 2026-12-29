<script setup lang="ts">
import { formatDate as formatDateValue } from '@/utils/format'
import { computed, onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useAdminBlogStore } from '@/stores/admin/blogStore'
import { categoriesApi } from '@/api/categories'
import type { BlogPostListItem, BlogPostWriteRequest, Category } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const blogStore = useAdminBlogStore()
// Permission seam (issue #170): blog write actions gate via the verified map.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const statusFilter = ref<'' | 'DRAFT' | 'PUBLISHED'>('')
const searchTimeout = ref<number | null>(null)

// ── Create / edit form ─────────────────────────────────────────

const showFormModal = ref(false)
const editingPost = ref<BlogPostListItem | null>(null)
const formError = ref('')
const saving = ref(false)
const form = ref({
  title: '',
  summary: '',
  content: '',
  featuredImage: null as File | null,
  featuredImageAltText: '',
  removeImage: false
})

const isEditing = computed(() => Boolean(editingPost.value))

// ── Category assignment modal ──────────────────────────────────

const showCategoryModal = ref(false)
const categoryTarget = ref<BlogPostListItem | null>(null)
const allCategories = ref<Category[]>([])
const selectedCategoryIds = ref<number[]>([])
const originalCategoryIds = ref<number[]>([])
const categoryError = ref('')
const categorySaving = ref(false)

// ── Confirm actions ────────────────────────────────────────────

type ConfirmKind = 'publish' | 'unpublish' | 'delete'
const confirmAction = ref<{ type: ConfirmKind; post: BlogPostListItem } | null>(null)
const actionError = ref('')

const columns = [
  { key: 'title', label: 'Title', width: '260px' },
  { key: 'categories', label: 'Categories', width: '180px' },
  { key: 'status', label: 'Status', width: '110px' },
  { key: 'published_at', label: 'Published', width: '120px' },
  { key: 'created_at', label: 'Created', width: '120px' },
  { key: 'actions', label: 'Actions', width: '280px' }
]

onMounted(() => {
  void blogStore.fetchPosts()
})

const applyFilters = () => {
  void blogStore.fetchPosts({
    search: searchQuery.value.trim() || undefined,
    status: statusFilter.value === '' ? undefined : statusFilter.value,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || statusFilter.value)

const clearFilters = () => {
  searchQuery.value = ''
  statusFilter.value = ''
  applyFilters()
}

const formatDate = (value?: string | null) => formatDateValue(value, { fallback: '-' })

const resetForm = () => {
  form.value = {
    title: '',
    summary: '',
    content: '',
    featuredImage: null,
    featuredImageAltText: '',
    removeImage: false
  }
  formError.value = ''
}

const openCreate = () => {
  editingPost.value = null
  resetForm()
  showFormModal.value = true
}

const openEdit = async (post: BlogPostListItem) => {
  formError.value = ''
  const result = await blogStore.fetchPost(post.id)
  if (!result.success || !blogStore.post) {
    formError.value = result.error || 'Failed to load the post'
    return
  }

  editingPost.value = post
  const detail = blogStore.post
  form.value = {
    title: detail.title,
    summary: detail.summary,
    content: detail.content,
    featuredImage: null,
    featuredImageAltText: detail.featured_image_alt_text,
    removeImage: false
  }
  showFormModal.value = true
}

const onFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  form.value.featuredImage = input.files?.[0] ?? null
  form.value.removeImage = false
}

const savePost = async () => {
  if (!form.value.title.trim()) {
    formError.value = 'Title is required'
    return
  }

  saving.value = true
  formError.value = ''

  const payload: BlogPostWriteRequest = {
    title: form.value.title.trim(),
    summary: form.value.summary,
    content: form.value.content,
    featured_image_alt_text: form.value.featuredImageAltText
  }
  if (form.value.featuredImage) {
    payload.featured_image = form.value.featuredImage
  } else if (form.value.removeImage && isEditing.value) {
    // No new file: clearing the cover is a plain JSON null.
    payload.featured_image = null
  }

  const result = editingPost.value
    ? await blogStore.updatePost(editingPost.value.id, payload)
    : await blogStore.createPost(payload)

  saving.value = false
  if (result.success) {
    showFormModal.value = false
  } else {
    formError.value = result.error || 'Failed to save the post'
  }
}

// ── Category assignment ────────────────────────────────────────

const openCategoryModal = async (post: BlogPostListItem) => {
  categoryTarget.value = post
  categoryError.value = ''
  originalCategoryIds.value = post.categories.map(category => category.id)
  selectedCategoryIds.value = [...originalCategoryIds.value]

  if (allCategories.value.length === 0) {
    try {
      const response = await categoriesApi.list({ page_size: 100, is_active: true })
      allCategories.value = response.results ?? []
    } catch {
      allCategories.value = []
    }
  }

  showCategoryModal.value = true
}

const toggleCategory = (id: number) => {
  const index = selectedCategoryIds.value.indexOf(id)
  if (index >= 0) selectedCategoryIds.value.splice(index, 1)
  else selectedCategoryIds.value.push(id)
}

const saveCategories = async () => {
  if (!categoryTarget.value) return

  categorySaving.value = true
  categoryError.value = ''

  const addIds = selectedCategoryIds.value.filter(id => !originalCategoryIds.value.includes(id))
  const removeIds = originalCategoryIds.value.filter(id => !selectedCategoryIds.value.includes(id))

  const result = await blogStore.setPostCategories(categoryTarget.value.id, addIds, removeIds)
  categorySaving.value = false

  if (result.success) {
    showCategoryModal.value = false
  } else {
    categoryError.value = result.error || 'Failed to update the categories'
  }
}

// ── Publish / unpublish / delete ───────────────────────────────

const requestAction = (type: ConfirmKind, post: BlogPostListItem, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmAction.value = { type, post }
}

const runAction = async () => {
  if (!confirmAction.value) return
  const { type, post } = confirmAction.value

  const result = type === 'publish'
    ? await blogStore.publishPost(post.id)
    : type === 'unpublish'
      ? await blogStore.unpublishPost(post.id)
      : await blogStore.deletePost(post.id)

  confirmAction.value = null
  if (!result.success) {
    actionError.value = result.error || 'Action failed'
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-start justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Blog Posts</h1>
        <p class="text-gray-500 mt-1">Create, edit and publish storefront blog posts</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addBlogPost)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
        @click="openCreate"
      >
        New Post
      </button>
    </div>

    <ErrorState
      v-if="blogStore.error"
      :message="blogStore.error"
      @retry="blogStore.fetchPosts()"
    />
    <ErrorState
      v-if="actionError"
      :message="actionError"
      :retryable="false"
    />

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search posts..."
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
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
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
          {{ blogStore.totalPosts }} posts
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="blogStore.posts"
      :loading="blogStore.loading"
      @row-click="openEdit"
    >
      <template #title="{ row }">
        <div class="max-w-xs">
          <p class="font-medium text-gray-900 truncate">{{ row.title }}</p>
          <p class="text-xs text-gray-500 truncate">/blog/{{ row.slug }}</p>
        </div>
      </template>
      <template #categories="{ row }">
        <div class="flex flex-wrap gap-1 max-w-[180px]">
          <span
            v-for="category in row.categories"
            :key="category.id"
            class="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-700"
          >
            {{ category.name }}
          </span>
          <span v-if="!row.categories.length" class="text-xs text-gray-400">—</span>
        </div>
      </template>
      <template #status="{ row }">
        <StatusBadge :status="row.status" size="sm" />
      </template>
      <template #published_at="{ value }">
        {{ formatDate(value) }}
      </template>
      <template #created_at="{ value }">
        {{ formatDate(value) }}
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeBlogPost)"
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openEdit(row)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeBlogPost)"
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openCategoryModal(row)"
          >
            Categories
          </button>
          <button
            v-if="row.status !== 'PUBLISHED' && can(ADMIN_PERMISSIONS.publishBlogPost)"
            class="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
            @click="requestAction('publish', row)"
          >
            Publish
          </button>
          <button
            v-if="row.status === 'PUBLISHED' && can(ADMIN_PERMISSIONS.unpublishBlogPost)"
            class="px-3 py-1 text-xs font-medium text-white bg-yellow-600 rounded hover:bg-yellow-700"
            @click="requestAction('unpublish', row)"
          >
            Unpublish
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteBlogPost)"
            class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestAction('delete', row)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="blogStore.pagination.count > blogStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!blogStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="blogStore.setPage(blogStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ blogStore.pagination.page }} of {{ Math.ceil(blogStore.pagination.count / blogStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!blogStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="blogStore.setPage(blogStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <!-- Create / edit -->
    <FormModal
      :show="showFormModal"
      :title="isEditing ? 'Edit Post' : 'New Post'"
      size="lg"
      @close="showFormModal = false"
      @submit="savePost"
    >
      <div class="space-y-4">
        <FormInput v-model="form.title" label="Title" required />

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Slug</label>
          <p class="text-sm text-gray-500">
            <template v-if="isEditing">
              <span class="font-mono text-gray-700">{{ editingPost?.slug }}</span>
              — generated from the title and kept so existing links keep working.
            </template>
            <template v-else>Generated from the title when the post is created.</template>
          </p>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Summary</label>
          <textarea
            v-model="form.summary"
            rows="2"
            maxlength="160"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="Shown on blog list cards (160 characters at most)"
          ></textarea>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Content (HTML)</label>
          <textarea
            v-model="form.content"
            rows="10"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
          ></textarea>
        </div>

        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Cover Image</label>
          <div v-if="blogStore.post?.featured_image && isEditing && !form.featuredImage && !form.removeImage" class="mb-2">
            <img
              :src="blogStore.post.featured_image"
              :alt="blogStore.post.featured_image_alt_text || blogStore.post.title"
              width="96"
              height="96"
              loading="lazy"
              decoding="async"
              class="h-24 w-24 rounded-lg object-cover"
            />
            <label class="mt-1 flex items-center gap-2 text-sm text-gray-600">
              <input v-model="form.removeImage" type="checkbox" />
              Remove the current image
            </label>
          </div>
          <input
            type="file"
            accept="image/*"
            class="block w-full text-sm text-gray-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
            @change="onFileChange"
          />
        </div>

        <FormInput v-model="form.featuredImageAltText" label="Cover Image Alt Text" />

        <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
      </div>

      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showFormModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="saving"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
        >
          {{ saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Post' }}
        </button>
      </template>
    </FormModal>

    <!-- Category assignment -->
    <FormModal
      :show="showCategoryModal"
      :title="`Categories — ${categoryTarget?.title ?? ''}`"
      size="md"
      @close="showCategoryModal = false"
      @submit="saveCategories"
    >
      <div class="space-y-2">
        <p class="text-sm text-gray-500">
          Categories are shared with the product catalogue.
        </p>
        <div v-if="!allCategories.length" class="text-sm text-gray-500">
          No categories available.
        </div>
        <label
          v-for="category in allCategories"
          :key="category.id"
          class="flex items-center gap-3 px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
        >
          <input
            type="checkbox"
            :checked="selectedCategoryIds.includes(category.id)"
            @change="toggleCategory(category.id)"
          />
          <span class="text-sm text-gray-800">{{ category.name }}</span>
          <span class="text-xs text-gray-400">/{{ category.slug }}</span>
        </label>
        <p v-if="categoryError" class="text-sm text-red-600">{{ categoryError }}</p>
      </div>

      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showCategoryModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="categorySaving"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
        >
          {{ categorySaving ? 'Saving…' : 'Save Categories' }}
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!confirmAction"
      :title="confirmAction?.type === 'publish'
        ? 'Publish Post'
        : confirmAction?.type === 'unpublish'
          ? 'Unpublish Post'
          : 'Delete Post'"
      :message="confirmAction?.type === 'publish'
        ? 'Publish this post? It becomes visible on the storefront at once.'
        : confirmAction?.type === 'unpublish'
          ? 'Return this post to draft? It stops being publicly readable.'
          : 'Delete this post? It is removed from the storefront and the admin list.'"
      :confirm-text="confirmAction?.type === 'delete' ? 'Delete' : confirmAction?.type === 'publish' ? 'Publish' : 'Unpublish'"
      :variant="confirmAction?.type === 'publish' ? 'primary' : 'danger'"
      @confirm="runAction"
      @cancel="confirmAction = null"
    />
  </div>
</template>
