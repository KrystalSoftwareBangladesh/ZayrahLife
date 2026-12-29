<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import CmsNavigationItemsModal from '@/components/cms/CmsNavigationItemsModal.vue'
import { useAdminCmsNavigationStore } from '@/stores/admin/cmsNavigationStore'
import type { CmsNavigationMenu, CmsNavigationMenuRequest } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

// Permission seam (issue #170): every CMS navigation op needs manage_cms_navigation.
const { can } = useAdminPermissions()

const navStore = useAdminCmsNavigationStore()

const showMenuModal = ref(false)
const editingMenu = ref<CmsNavigationMenu | null>(null)
const submitting = ref(false)
const formError = ref('')
const form = reactive({ name: '', key: '' })

const showItems = ref(false)
const itemsMenuId = ref<number | null>(null)

const confirmDelete = ref<CmsNavigationMenu | null>(null)
const confirmRunning = ref(false)
const actionError = ref('')

const columns = [
  { key: 'name', label: 'Menu', width: '240px' },
  { key: 'key', label: 'Key', width: '180px' },
  { key: 'active', label: 'Status', width: '130px' },
  { key: 'actions', label: 'Actions', width: '220px' }
]

onMounted(() => {
  void navStore.fetchMenus()
})

const keyHint = computed(() => 'The key is what the storefront asks for (e.g. "header" or "footer").')

const openCreate = () => {
  editingMenu.value = null
  form.name = ''
  form.key = ''
  formError.value = ''
  actionError.value = ''
  showMenuModal.value = true
}

const openEdit = (menu: CmsNavigationMenu, event?: Event) => {
  event?.stopPropagation()
  editingMenu.value = menu
  form.name = menu.name
  form.key = menu.key
  formError.value = ''
  actionError.value = ''
  showMenuModal.value = true
}

const openItems = (menu: CmsNavigationMenu, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  itemsMenuId.value = menu.id
  showItems.value = true
}

const handleSubmit = async () => {
  const payload: CmsNavigationMenuRequest = { name: form.name.trim(), key: form.key.trim() }
  if (!payload.name || !payload.key) {
    formError.value = 'Name and key are both required'
    return
  }
  submitting.value = true
  formError.value = ''
  const result = editingMenu.value
    ? await navStore.updateMenu(editingMenu.value.id, payload)
    : await navStore.createMenu(payload)
  submitting.value = false
  if (result.success) {
    showMenuModal.value = false
  } else {
    formError.value = result.error || 'Failed to save the menu'
  }
}

const runDelete = async () => {
  const menu = confirmDelete.value
  if (!menu) return
  confirmRunning.value = true
  const result = await navStore.removeMenu(menu.id)
  confirmRunning.value = false
  confirmDelete.value = null
  if (!result.success) actionError.value = result.error || 'Failed to delete the menu'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">CMS Navigation</h1>
        <p class="text-gray-500 mt-1">Menus and their nested links for the storefront header and footer</p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.manageCmsNavigation)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="openCreate"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        New Menu
      </button>
    </div>

    <ErrorState
      v-if="navStore.error || actionError"
      :message="actionError || navStore.error || ''"
      @retry="navStore.fetchMenus()"
    />

    <DataTable :columns="columns" :data="navStore.menus" :loading="navStore.loading">
      <template #name="{ row }">
        <p class="font-medium text-gray-900">{{ row.name }}</p>
      </template>
      <template #key="{ row }">
        <code class="text-sm text-gray-700">{{ row.key }}</code>
      </template>
      <template #active="{ row }">
        <StatusBadge :status="row.is_active ? 'ACTIVE' : 'INACTIVE'" size="sm" />
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsNavigation)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openItems(row, $event)"
          >
            Items
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsNavigation)"
            class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="openEdit(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCmsNavigation)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="confirmDelete = row"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <FormModal
      :show="showMenuModal"
      :title="editingMenu ? `Edit menu — ${editingMenu.name}` : 'New menu'"
      @close="showMenuModal = false"
      @submit="handleSubmit"
    >
      <div class="space-y-4">
        <FormInput v-model="form.name" label="Name" placeholder="Header" />
        <FormInput v-model="form.key" label="Key" placeholder="header" />
        <p class="text-xs text-gray-500">{{ keyHint }}</p>
        <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
      </div>

      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showMenuModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
        >
          {{ submitting ? 'Saving…' : 'Save' }}
        </button>
      </template>
    </FormModal>

    <CmsNavigationItemsModal :show="showItems" :menu-id="itemsMenuId" @close="showItems = false" />

    <ConfirmModal
      :show="!!confirmDelete"
      title="Delete Menu"
      :message="`Delete the menu '${confirmDelete?.name ?? ''}' and all of its items?`"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDelete"
      @cancel="confirmDelete = null"
    />
  </div>
</template>
