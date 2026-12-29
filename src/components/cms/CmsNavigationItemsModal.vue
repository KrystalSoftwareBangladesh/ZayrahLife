<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { siblingGroups, useAdminCmsNavigationStore } from '@/stores/admin/cmsNavigationStore'
import type { CmsNavigationMenuItem, CmsNavigationItemRequest, CmsNavLinkType } from '@/api/types'

/** Nested-item workspace for one menu: CRUD plus per-sibling-group reorder. */
const props = defineProps<{
  show: boolean
  menuId: number | null
}>()

const emit = defineEmits<{ close: [] }>()

const store = useAdminCmsNavigationStore()
const busy = ref(false)
const localError = ref('')

interface FlatItem {
  item: CmsNavigationMenuItem
  depth: number
}

/** Depth-first display order of the flat item rows. */
const flatItems = computed<FlatItem[]>(() => {
  const groups = siblingGroups(store.detail?.items ?? [])
  const out: FlatItem[] = []
  const seen = new Set<number>()
  const walk = (key: string, depth: number): void => {
    for (const item of groups.get(key) ?? []) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      out.push({ item, depth })
      walk(String(item.id), depth + 1)
    }
  }
  walk('root', 0)
  return out
})

const parentOptions = computed(() => [
  { value: '', label: 'Top level' },
  ...flatItems.value.map(({ item }) => ({ value: String(item.id), label: item.label }))
])

const pageOptions = computed(() =>
  store.pageOptions.map(page => ({ value: String(page.id), label: `${page.title} (${page.path})` }))
)

const LINK_OPTIONS = [
  { value: 'PAGE', label: 'CMS page' },
  { value: 'EXTERNAL', label: 'External URL' }
]

const form = reactive({
  label: '',
  link_type: 'PAGE' as CmsNavLinkType,
  page: '',
  external_url: '',
  parent: '',
  is_visible: true,
  open_in_new_tab: false
})

const editItemId = ref<number | null>(null)
const confirmDelete = ref<CmsNavigationMenuItem | null>(null)
const confirmRunning = ref(false)

function resetForm(): void {
  form.label = ''
  form.link_type = 'PAGE'
  form.page = ''
  form.external_url = ''
  form.parent = ''
  form.is_visible = true
  form.open_in_new_tab = false
}

function startEdit(item: CmsNavigationMenuItem): void {
  editItemId.value = item.id
  form.label = item.label
  form.link_type = item.link_type
  form.page = item.page != null ? String(item.page) : ''
  form.external_url = item.external_url
  form.parent = item.parent != null ? String(item.parent) : ''
  form.is_visible = item.is_visible
  form.open_in_new_tab = item.open_in_new_tab
}

function buildPayload(): CmsNavigationItemRequest {
  return {
    label: form.label.trim(),
    link_type: form.link_type,
    parent: form.parent ? Number(form.parent) : null,
    page: form.link_type === 'PAGE' && form.page ? Number(form.page) : null,
    external_url: form.link_type === 'EXTERNAL' ? form.external_url.trim() : '',
    is_visible: form.is_visible,
    open_in_new_tab: form.open_in_new_tab
  }
}

async function run(op: () => Promise<{ success: boolean; error?: string }>): Promise<boolean> {
  busy.value = true
  localError.value = ''
  const result = await op()
  busy.value = false
  if (!result.success) {
    localError.value = result.error || 'The menu change failed'
    return false
  }
  return true
}

async function handleSubmit(): Promise<void> {
  if (props.menuId == null) return
  if (!form.label.trim()) {
    localError.value = 'Label is required'
    return
  }
  if (form.link_type === 'PAGE' && !form.page) {
    localError.value = 'Choose the page this item links to'
    return
  }
  if (form.link_type === 'EXTERNAL' && !form.external_url.trim()) {
    localError.value = 'Enter the external URL'
    return
  }

  const payload = buildPayload()
  const done = editItemId.value == null
    ? await run(() => store.createItem(props.menuId!, payload))
    : await run(() => store.updateItem(props.menuId!, editItemId.value!, payload))
  if (done) {
    editItemId.value = null
    resetForm()
  }
}

/** Moves the item inside its current sibling group. */
async function move(item: CmsNavigationMenuItem, delta: number): Promise<void> {
  if (props.menuId == null) return
  const groups = siblingGroups(store.detail?.items ?? [])
  const key = item.parent == null ? 'root' : String(item.parent)
  const siblings = (groups.get(key) ?? []).map(entry => entry.id)
  const index = siblings.indexOf(item.id)
  const target = index + delta
  if (index < 0 || target < 0 || target >= siblings.length) return
  siblings.splice(target, 0, siblings.splice(index, 1)[0])
  await run(() => store.reorderItems(props.menuId!, { parent: item.parent, order: siblings }))
}

async function runDelete(): Promise<void> {
  const item = confirmDelete.value
  if (!item || props.menuId == null) return
  confirmRunning.value = true
  await run(() => store.removeItem(props.menuId!, item.id))
  confirmRunning.value = false
  confirmDelete.value = null
}

watch(
  () => props.show,
  visible => {
    if (!visible) return
    localError.value = ''
    editItemId.value = null
    resetForm()
    if (props.menuId != null) {
      void store.fetchMenuDetail(props.menuId)
      void store.loadPageOptions()
    }
  }
)
</script>

<template>
  <FormModal
    :show="show"
    :title="`Menu items — ${store.detail?.name ?? ''}`"
    size="xl"
    @close="emit('close')"
    @submit="handleSubmit"
  >
    <div class="space-y-6">
      <p v-if="localError" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">{{ localError }}</p>

      <!-- Items tree -->
      <div class="space-y-2">
        <p class="text-sm font-semibold text-gray-700">Items</p>
        <p v-if="flatItems.length === 0" class="text-sm text-gray-500">No items yet — add one below.</p>
        <div
          v-for="({ item, depth }, index) in flatItems"
          :key="item.id"
          class="border border-gray-200 rounded-lg px-3 py-2"
          :style="{ marginLeft: `${depth * 24}px` }"
          :class="item.is_visible ? '' : 'opacity-60'"
        >
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex-1 min-w-[180px]">
              <p class="font-medium text-gray-900">
                {{ item.label }}
                <span class="ml-2 text-xs text-gray-500">{{ item.link_type === 'PAGE' ? `page #${item.page}` : item.external_url }}</span>
              </p>
              <p v-if="!item.is_visible || item.open_in_new_tab" class="text-xs text-gray-500">
                <span v-if="!item.is_visible">Hidden</span>
                <span v-if="item.open_in_new_tab"> Opens in a new tab</span>
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button
                class="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50"
                :disabled="busy || index === 0"
                title="Move up"
                @click="move(item, -1)"
              >
                ↑
              </button>
              <button
                class="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50"
                :disabled="busy || index === flatItems.length - 1"
                title="Move down"
                @click="move(item, 1)"
              >
                ↓
              </button>
              <button
                class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
                @click="startEdit(item)"
              >
                Edit
              </button>
              <button
                class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
                @click="confirmDelete = item"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Add / edit item -->
      <div class="border-t border-gray-200 pt-4 space-y-3">
        <p class="text-sm font-semibold text-gray-700">
          {{ editItemId == null ? 'Add item' : `Edit item #${editItemId}` }}
        </p>
        <FormInput v-model="form.label" label="Label" placeholder="About us" />
        <FormSelect v-model="form.link_type" label="Link type" :options="LINK_OPTIONS" placeholder="Select a link type" />
        <FormSelect
          v-if="form.link_type === 'PAGE'"
          v-model="form.page"
          label="CMS page"
          :options="pageOptions"
          placeholder="Select a page"
        />
        <FormInput v-else v-model="form.external_url" label="External URL" placeholder="https://…" />
        <FormSelect v-model="form.parent" label="Parent item" :options="parentOptions" placeholder="Top level" />
        <div class="flex gap-6">
          <label class="flex items-center gap-2 text-sm text-gray-700">
            <input
              v-model="form.is_visible"
              type="checkbox"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Visible
          </label>
          <label class="flex items-center gap-2 text-sm text-gray-700">
            <input
              v-model="form.open_in_new_tab"
              type="checkbox"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Open in a new tab
          </label>
        </div>
        <div class="flex gap-2">
          <button
            type="button"
            class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
            :disabled="busy"
            @click="handleSubmit"
          >
            {{ editItemId == null ? 'Add item' : 'Save item' }}
          </button>
          <button
            v-if="editItemId != null"
            type="button"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            @click="editItemId = null"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Close
      </button>
    </template>
  </FormModal>

  <ConfirmModal
    :show="!!confirmDelete"
    title="Delete Menu Item"
    :message="`Delete '${confirmDelete?.label ?? ''}'? Its sub-items are removed with it.`"
    confirm-text="Delete"
    variant="danger"
    @confirm="runDelete"
    @cancel="confirmDelete = null"
  />
</template>
