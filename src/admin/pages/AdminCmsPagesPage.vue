<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import CmsPageFormModal from '@/components/cms/CmsPageFormModal.vue'
import CmsSectionWorkspaceModal from '@/components/cms/CmsSectionWorkspaceModal.vue'
import CmsRevisionsModal from '@/components/cms/CmsRevisionsModal.vue'
import CmsPreviewModal from '@/components/cms/CmsPreviewModal.vue'
import { statusOf, useAdminCmsPageStore, type CmsPageStatus } from '@/stores/admin/cmsPageStore'
import type {
  CmsPageCreateRequest,
  CmsPageDetail,
  CmsPageListRow,
  CmsPageRevision,
  CmsPageUpdateRequest,
  CmsPreviewPage
} from '@/api/types'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const cmsStore = useAdminCmsPageStore()
// Permission seam (issue #170): CMS page lifecycle + composition actions
// gate via the verified map (rollback/preview share publish/change perms).
const { can } = useAdminPermissions()

const searchQuery = ref('')
const searchTimeout = ref<number | null>(null)

const showFormModal = ref(false)
const selectedPage = ref<CmsPageDetail | null>(null)
const submitting = ref(false)
const formError = ref('')

const workspacePageId = ref<number | null>(null)
const showWorkspace = ref(false)

const showRevisions = ref(false)
const revisionsTitle = ref('')
const revisionsPageId = ref<number | null>(null)
const revisionsLoading = ref(false)
const revisionError = ref('')
const revisions = ref<CmsPageRevision[]>([])

const showPreview = ref(false)
const previewLoading = ref(false)
const previewError = ref('')
const previewData = ref<CmsPreviewPage | null>(null)

type LifecycleAction = 'publish' | 'unpublish' | 'archive' | 'restore' | 'delete'

type CmsConfirmAction =
  | { type: LifecycleAction; page: CmsPageListRow }
  | { type: 'rollback'; pageId: number; revisionId: number }

const confirmAction = ref<CmsConfirmAction | null>(null)
const confirmRunning = ref(false)
const actionError = ref('')

const confirmCopy = computed((): { title: string; message: string; confirmText: string; variant: 'danger' | 'warning' | 'primary' } => {
  const action = confirmAction.value
  switch (action?.type) {
    case 'publish':
      return {
        title: 'Publish Page',
        message: 'Publish this page? Its current draft becomes the live version.',
        confirmText: 'Publish',
        variant: 'primary'
      }
    case 'unpublish':
      return {
        title: 'Unpublish Page',
        message: 'Take this page off the public site? Its content is kept and it can be published again.',
        confirmText: 'Unpublish',
        variant: 'warning'
      }
    case 'archive':
      return {
        title: 'Archive Page',
        message: 'Archive this page? It disappears from the site until it is restored.',
        confirmText: 'Archive',
        variant: 'warning'
      }
    case 'restore':
      return {
        title: 'Restore Page',
        message: 'Restore this archived page? It returns to the table and can be published again.',
        confirmText: 'Restore',
        variant: 'primary'
      }
    case 'rollback':
      return {
        title: 'Roll Back Page',
        message: `Restore revision #${action.revisionId} as the page's current content?`,
        confirmText: 'Roll Back',
        variant: 'warning'
      }
    default:
      return {
        title: 'Delete Page',
        message: 'Delete this page permanently? This cannot be undone.',
        confirmText: 'Delete',
        variant: 'danger'
      }
  }
})

const columns = [
  { key: 'page', label: 'Page', width: '260px' },
  { key: 'template', label: 'Template', width: '120px' },
  { key: 'status', label: 'Status', width: '190px' },
  { key: 'published', label: 'Last published', width: '170px' },
  { key: 'actions', label: 'Actions', width: '330px' }
]

onMounted(() => {
  void cmsStore.fetchPages()
})

onUnmounted(() => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
})

const applySearch = () => {
  void cmsStore.fetchPages({ search: searchQuery.value.trim(), page: 1 })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applySearch, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () =>
  Boolean(searchQuery.value || cmsStore.filters.status || cmsStore.filters.archived)

const clearFilters = () => {
  searchQuery.value = ''
  cmsStore.filters.status = ''
  cmsStore.filters.archived = ''
  applySearch()
}

/** Badge status from the backend fields; "unpublished changes" is shown as its own note. */
const badgeStatus = (page: CmsPageListRow): string => {
  const status: CmsPageStatus = statusOf(page)
  return status === 'CHANGES' ? 'PUBLISHED' : status
}

const formatDateTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'Never'

const openCreateModal = () => {
  selectedPage.value = null
  formError.value = ''
  actionError.value = ''
  showFormModal.value = true
}

const openEditModal = async (page: CmsPageListRow) => {
  actionError.value = ''
  const detail = await cmsStore.fetchPageDetail(page.id)
  if (!detail) return
  selectedPage.value = detail
  formError.value = ''
  showFormModal.value = true
}

const handleRowClick = (page: CmsPageListRow) => {
  void openEditModal(page)
}

const handleFormSubmit = async (payload: CmsPageCreateRequest | CmsPageUpdateRequest) => {
  submitting.value = true
  formError.value = ''

  if (selectedPage.value) {
    const result = await cmsStore.updatePage(selectedPage.value.id, payload as CmsPageUpdateRequest)
    submitting.value = false
    if (result.success) {
      showFormModal.value = false
    } else {
      formError.value = result.error || 'Failed to update the page'
    }
    return
  }

  const result = await cmsStore.createPage(payload as CmsPageCreateRequest)
  submitting.value = false
  if (result.success) {
    showFormModal.value = false
  } else {
    formError.value = result.error || 'Failed to create the page'
  }
}

const openWorkspace = (page: CmsPageListRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  workspacePageId.value = page.id
  showWorkspace.value = true
}

const openRevisions = async (page: CmsPageListRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  revisionsTitle.value = page.title
  revisionsPageId.value = page.id
  revisionsLoading.value = true
  revisionError.value = ''
  showRevisions.value = true
  await cmsStore.fetchRevisions(page.id)
  revisions.value = cmsStore.revisions
  revisionsLoading.value = false
  if (cmsStore.error) revisionError.value = cmsStore.error
}

const requestRollback = (revisionId: number) => {
  if (revisionsPageId.value == null) return
  actionError.value = ''
  confirmAction.value = { type: 'rollback', pageId: revisionsPageId.value, revisionId }
}

const openPreview = async (page: CmsPageListRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  previewData.value = null
  previewError.value = ''
  previewLoading.value = true
  showPreview.value = true
  const result = await cmsStore.previewPage(page.id)
  previewLoading.value = false
  if (result.success && result.result) {
    previewData.value = result.result
  } else {
    previewError.value = result.error || 'Failed to build the preview'
  }
}

const requestAction = (type: LifecycleAction, page: CmsPageListRow, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  confirmAction.value = { type, page }
}

const runConfirm = async () => {
  if (!confirmAction.value || confirmRunning.value) return
  confirmRunning.value = true
  const action = confirmAction.value

  if (action.type === 'rollback') {
    const result = await cmsStore.rollbackPage(action.pageId, action.revisionId)
    confirmRunning.value = false
    confirmAction.value = null
    if (!result.success) {
      actionError.value = result.error || 'Failed to roll the page back'
    } else {
      showRevisions.value = false
    }
    return
  }

  if (action.type === 'delete') {
    const result = await cmsStore.removePage(action.page.id)
    confirmRunning.value = false
    confirmAction.value = null
    if (!result.success) actionError.value = result.error || 'Failed to delete the page'
    return
  }

  const result = await cmsStore.runLifecycle(action.type, action.page.id)
  confirmRunning.value = false
  confirmAction.value = null
  if (!result.success) actionError.value = result.error || `Failed to ${action.type} the page`
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">CMS Pages</h1>
        <p class="text-gray-500 mt-1">Manage content pages, their sections and publishing</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addCmsPage)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreateModal"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Page
      </button>
    </div>

    <ErrorState
      v-if="cmsStore.error || actionError"
      :message="actionError || cmsStore.error || ''"
      @retry="cmsStore.fetchPages()"
    />

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput v-model="searchQuery" placeholder="Search by title or slug..." @input="handleSearch" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            v-model="cmsStore.filters.status"
            class="w-44 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All</option>
            <option value="LIVE">Published</option>
            <option value="CHANGES">Unpublished changes</option>
            <option value="DRAFT">Draft</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Archived</label>
          <select
            v-model="cmsStore.filters.archived"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All</option>
            <option value="active">Active only</option>
            <option value="archived">Archived only</option>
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
          {{ cmsStore.visiblePages.length }} of {{ cmsStore.totalPages }} pages
        </div>
      </div>
    </div>

    <DataTable
      :columns="columns"
      :data="cmsStore.visiblePages"
      :loading="cmsStore.loading"
      @row-click="handleRowClick"
    >
      <template #page="{ row }">
        <div>
          <p class="font-medium text-gray-900">{{ row.title }}</p>
          <p class="text-xs text-gray-500">{{ row.url_path }}</p>
        </div>
      </template>
      <template #template="{ row }">
        {{ row.template_key }}
      </template>
      <template #status="{ row }">
        <div>
          <StatusBadge :status="badgeStatus(row)" size="sm" />
          <p v-if="row.has_unpublished_changes" class="text-xs text-amber-600 mt-1">Unpublished changes</p>
          <p v-if="row.archived_at" class="text-xs text-gray-500 mt-1">Archived</p>
        </div>
      </template>
      <template #published="{ row }">
        <span class="text-sm text-gray-700">{{ formatDateTime(row.last_published_at) }}</span>
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEditModal(row)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openWorkspace(row, $event)"
          >
            Sections
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.viewCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openRevisions(row, $event)"
          >
            History
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-cyan-600 rounded hover:bg-cyan-700"
            @click="openPreview(row, $event)"
          >
            Preview
          </button>
          <button
            v-if="!row.live && can(ADMIN_PERMISSIONS.publishCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
            @click="requestAction('publish', row, $event)"
          >
            Publish
          </button>
          <button
            v-if="row.live && can(ADMIN_PERMISSIONS.unpublishCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-amber-600 rounded hover:bg-amber-700"
            @click="requestAction('unpublish', row, $event)"
          >
            Unpublish
          </button>
          <button
            v-if="!row.archived_at && can(ADMIN_PERMISSIONS.archiveCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="requestAction('archive', row, $event)"
          >
            Archive
          </button>
          <button
            v-if="row.archived_at && can(ADMIN_PERMISSIONS.archiveCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-indigo-600 rounded hover:bg-indigo-700"
            @click="requestAction('restore', row, $event)"
          >
            Restore
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteCmsPage)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestAction('delete', row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="cmsStore.totalPages > cmsStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!cmsStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="cmsStore.setPage(cmsStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ cmsStore.pagination.page }} of {{ Math.ceil(cmsStore.totalPages / cmsStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!cmsStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="cmsStore.setPage(cmsStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <CmsPageFormModal
      :show="showFormModal"
      :page="selectedPage"
      :submitting="submitting"
      :error="formError"
      @close="showFormModal = false"
      @submit="handleFormSubmit"
    />

    <CmsSectionWorkspaceModal :show="showWorkspace" :page-id="workspacePageId" @close="showWorkspace = false" />

    <CmsRevisionsModal
      :show="showRevisions"
      :title="revisionsTitle"
      :revisions="revisions"
      :loading="revisionsLoading"
      :error="revisionError"
      @close="showRevisions = false"
      @rollback="requestRollback"
    />

    <CmsPreviewModal
      :show="showPreview"
      :preview="previewData"
      :loading="previewLoading"
      :error="previewError"
      @close="showPreview = false"
    />

    <ConfirmModal
      :show="!!confirmAction"
      :title="confirmCopy.title"
      :message="confirmCopy.message"
      :confirm-text="confirmCopy.confirmText"
      :variant="confirmCopy.variant"
      @confirm="runConfirm"
      @cancel="confirmAction = null"
    />
  </div>
</template>
