<script setup lang="ts">
import { formatDate as formatDateValue } from '@/utils/format'
import { computed, onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useAdminBlogTagStore } from '@/stores/admin/blogTagStore'
import type { BlogTagListItem } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const tagStore = useAdminBlogTagStore()
// Permission seam (issue #170): tag write actions gate via the verified map.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const onlyInappropriate = ref(false)
const searchTimeout = ref<number | null>(null)

// ── Create / edit form ─────────────────────────────────────────

const showFormModal = ref(false)
const editingTag = ref<BlogTagListItem | null>(null)
const formName = ref('')
const formError = ref('')
const saving = ref(false)

// ── Confirm actions ────────────────────────────────────────────

type ConfirmKind = 'delete' | 'fix-name' | 'fix-all'
const confirmAction = ref<{ type: ConfirmKind; tag?: BlogTagListItem } | null>(null)
const actionError = ref('')

const confirmTitle = computed(() => {
  if (!confirmAction.value) return 'Confirm Action'
  if (confirmAction.value.type === 'delete') return 'Delete Tag'
  return confirmAction.value.type === 'fix-name' ? 'Fix Tag Name' : 'Fix All Tag Names'
})

const confirmMessage = computed(() => {
  const action = confirmAction.value
  if (!action) return ''
  if (action.type === 'delete') {
    return 'Delete this tag? It is detached from its posts and removed from the storefront.'
  }
  if (action.type === 'fix-name') {
    return `Rewrite "${action.tag?.name ?? ''}" so it satisfies today's name rule? The slug is unchanged.`
  }
  return "Rewrite every tag name that fails today's name rule? Slugs are unchanged."
})

const confirmText = computed(() => (confirmAction.value?.type === 'delete' ? 'Delete' : 'Fix Name'))

const columns = [
  { key: 'name', label: 'Name', width: '220px' },
  { key: 'slug', label: 'Slug', width: '200px' },
  { key: 'is_active', label: 'Status', width: '110px' },
  { key: 'created_at', label: 'Created', width: '120px' },
  { key: 'actions', label: 'Actions', width: '220px' }
]

onMounted(() => {
  void tagStore.fetchTags()
})

const applyFilters = () => {
  void tagStore.fetchTags({
    search: searchQuery.value.trim() || undefined,
    inappropriate: onlyInappropriate.value ? true : undefined,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || onlyInappropriate.value)

const clearFilters = () => {
  searchQuery.value = ''
  onlyInappropriate.value = false
  applyFilters()
}

const formatDate = (value?: string | null) => formatDateValue(value, { fallback: '-' })

const openCreate = () => {
  editingTag.value = null
  formName.value = ''
  formError.value = ''
  showFormModal.value = true
}

const openEdit = (tag: BlogTagListItem) => {
  editingTag.value = tag
  formName.value = tag.name
  formError.value = ''
  showFormModal.value = true
}

const saveTag = async () => {
  const name = formName.value.trim()
  if (!name) {
    formError.value = 'Name is required'
    return
  }

  saving.value = true
  formError.value = ''

  const result = editingTag.value
    ? await tagStore.updateTag(editingTag.value.id, { name })
    : await tagStore.createTag({ name })

  saving.value = false
  if (result.success) {
    showFormModal.value = false
  } else {
    formError.value = result.error || 'Failed to save the tag'
  }
}

const requestAction = (type: ConfirmKind, tag: BlogTagListItem | undefined, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmAction.value = { type, tag }
}

const runAction = async () => {
  if (!confirmAction.value) return
  const { type, tag } = confirmAction.value

  const result = type === 'delete' && tag
    ? await tagStore.deleteTag(tag.id)
    : type === 'fix-name' && tag
      ? await tagStore.fixTagName(tag.id)
      : await tagStore.fixTagNames()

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
        <h1 class="text-2xl font-bold text-gray-900">Blog Tags</h1>
        <p class="text-gray-500 mt-1">Manage the editorial tags attached to blog posts</p>
      </div>
      <div class="flex gap-2">
        <button
          v-if="can(ADMIN_PERMISSIONS.changeBlogTag)"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="requestAction('fix-all', undefined)"
        >
          Fix All Names
        </button>
        <button
          v-if="can(ADMIN_PERMISSIONS.addBlogTag)"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
          @click="openCreate"
        >
          New Tag
        </button>
      </div>
    </div>

    <ErrorState
      v-if="tagStore.error"
      :message="tagStore.error"
      @retry="tagStore.fetchTags()"
    />
    <div v-if="tagStore.message" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ tagStore.message }}
    </div>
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
            placeholder="Search tags..."
            @input="handleSearch"
          />
        </div>
        <label class="flex items-center gap-2 text-sm text-gray-700 pb-2">
          <input v-model="onlyInappropriate" type="checkbox" @change="applyFilters" />
          Only names that need a fix
        </label>
        <button
          v-if="hasFilters()"
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          @click="clearFilters"
        >
          Clear
        </button>
        <div class="text-sm text-gray-500 ml-auto">
          {{ tagStore.totalTags }} tags
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="tagStore.tags"
      :loading="tagStore.loading"
    >
      <template #name="{ row }">
        <span class="font-medium">{{ row.name }}</span>
      </template>
      <template #slug="{ row }">
        <span class="font-mono text-xs text-gray-500">{{ row.slug }}</span>
      </template>
      <template #is_active="{ row }">
        <StatusBadge :status="row.is_active ? 'ACTIVE' : 'INACTIVE'" size="sm" />
      </template>
      <template #created_at="{ value }">
        {{ formatDate(value) }}
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeBlogTag)"
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openEdit(row)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeBlogTag)"
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="requestAction('fix-name', row)"
          >
            Fix Name
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteBlogTag)"
            class="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
            @click="requestAction('delete', row)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="tagStore.pagination.count > tagStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!tagStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="tagStore.setPage(tagStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ tagStore.pagination.page }} of {{ Math.ceil(tagStore.pagination.count / tagStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!tagStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="tagStore.setPage(tagStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <!-- Create / edit -->
    <FormModal
      :show="showFormModal"
      :title="editingTag ? 'Edit Tag' : 'New Tag'"
      size="sm"
      @close="showFormModal = false"
      @submit="saveTag"
    >
      <div class="space-y-4">
        <FormInput v-model="formName" label="Name" required />
        <p v-if="editingTag" class="text-sm text-gray-500">
          The slug (<span class="font-mono">{{ editingTag.slug }}</span>) is kept so existing links keep working.
        </p>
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
          {{ saving ? 'Saving…' : editingTag ? 'Save Changes' : 'Create Tag' }}
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!confirmAction"
      :title="confirmTitle"
      :message="confirmMessage"
      :confirm-text="confirmText"
      :variant="confirmAction?.type === 'delete' ? 'danger' : 'primary'"
      @confirm="runAction"
      @cancel="confirmAction = null"
    />
  </div>
</template>
