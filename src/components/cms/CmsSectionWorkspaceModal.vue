<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useAdminCmsPageStore } from '@/stores/admin/cmsPageStore'
import type {
  CmsPageSectionRow,
  CmsPageSectionWriteRequest,
  CmsSectionBlock,
  CmsSectionType
} from '@/api/types'

/**
 * Composition workspace for one page: the page's rows come from the page
 * detail (there is no `GET .../sections/` list route), and every row
 * mutation is followed by a detail refresh.
 */
const props = defineProps<{
  show: boolean
  pageId: number | string | null
}>()

const emit = defineEmits<{ close: [] }>()

const store = useAdminCmsPageStore()
const busy = ref(false)
const localError = ref('')

const rows = computed<CmsPageSectionRow[]>(() => {
  const sections = store.detail?.sections ?? []
  return [...sections].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id)
})

const globalOptions = computed(() =>
  store.globalSections.map(section => ({ value: String(section.id), label: `${section.name} (#${section.id})` }))
)

// ── add form ────────────────────────────────────────────────────

const addForm = reactive({
  mode: 'inline' as 'inline' | 'global',
  name: '',
  blockType: 'hero_banner',
  valueJson: '{}',
  globalSectionId: ''
})

const showGlobalCreate = ref(false)
const globalCreate = reactive({
  name: '',
  section_type: 'rich_text',
  valueJson: '{}'
})

function resetAddForm(): void {
  addForm.mode = 'inline'
  addForm.name = ''
  addForm.blockType = 'hero_banner'
  addForm.valueJson = '{}'
  addForm.globalSectionId = ''
  showGlobalCreate.value = false
  globalCreate.name = ''
  globalCreate.section_type = 'rich_text'
  globalCreate.valueJson = '{}'
}

// ── edit form ───────────────────────────────────────────────────

const editRowId = ref<number | null>(null)
const editForm = reactive({
  name: '',
  blockType: 'hero_banner',
  valueJson: '{}',
  archived: false
})

const confirmDelete = ref<CmsPageSectionRow | null>(null)
const confirmRunning = ref(false)

function parseValue(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function blockLabelOf(row: CmsPageSectionRow): string {
  if (row.global_section != null) return `Global section #${row.global_section}`
  const block = row.content?.[0]
  return block ? `Inline — ${block.type}` : 'Inline'
}

function previewOf(row: CmsPageSectionRow): string {
  const block = row.content?.[0]
  if (!block || !block.value || typeof block.value !== 'object') return ''
  const record = block.value as Record<string, unknown>
  for (const key of ['heading', 'title', 'text', 'body', 'content', 'name', 'label']) {
    const value = record[key]
    if (typeof value === 'string' && value) return value.slice(0, 80)
  }
  return ''
}

async function run(op: () => Promise<{ success: boolean; error?: string }>): Promise<boolean> {
  busy.value = true
  localError.value = ''
  const result = await op()
  busy.value = false
  if (!result.success) {
    localError.value = result.error || 'The section change failed'
    return false
  }
  return true
}

async function handleAdd(): Promise<void> {
  if (props.pageId == null) return

  if (addForm.mode === 'global') {
    const globalId = Number(addForm.globalSectionId)
    if (!globalId) {
      localError.value = 'Choose a global section to add'
      return
    }
    const payload: CmsPageSectionWriteRequest = { global_section: globalId }
    if (addForm.name.trim()) payload.name = addForm.name.trim()
    if (await run(() => store.addSection(props.pageId!, payload))) resetAddForm()
    return
  }

  const value = parseValue(addForm.valueJson)
  if (!value) {
    localError.value = 'Section value must be a JSON object'
    return
  }
  const block: CmsSectionBlock = { type: addForm.blockType, value }
  const payload: CmsPageSectionWriteRequest = {
    name: addForm.name.trim() || addForm.blockType,
    content: [block]
  }
  if (await run(() => store.addSection(props.pageId!, payload))) resetAddForm()
}

async function handleCreateGlobal(): Promise<void> {
  const value = parseValue(globalCreate.valueJson)
  if (!value) {
    localError.value = 'Global section value must be a JSON object'
    return
  }
  if (!globalCreate.name.trim()) {
    localError.value = 'Global section name is required'
    return
  }
  const result = await store.createGlobalSection({
    name: globalCreate.name.trim(),
    section_type: globalCreate.section_type as CmsSectionType,
    content: [{ type: globalCreate.section_type, value }]
  })
  if (!result.success) {
    localError.value = result.error || 'Failed to create the global section'
    return
  }
  showGlobalCreate.value = false
  globalCreate.name = ''
  if (result.result != null) addForm.globalSectionId = String(result.result)
}

function startEdit(row: CmsPageSectionRow): void {
  editRowId.value = row.id
  editForm.name = row.name
  editForm.archived = row.archived_at != null
  const block = row.content?.[0]
  editForm.blockType = block?.type ?? 'hero_banner'
  editForm.valueJson = JSON.stringify(block?.value ?? {}, null, 2)
}

async function saveEdit(): Promise<void> {
  if (props.pageId == null || editRowId.value == null) return
  const payload: CmsPageSectionWriteRequest = { name: editForm.name.trim(), archived: editForm.archived }
  if (store.detail?.sections.find(row => row.id === editRowId.value)?.global_section == null) {
    const value = parseValue(editForm.valueJson)
    if (!value) {
      localError.value = 'Section value must be a JSON object'
      return
    }
    payload.content = [{ type: editForm.blockType, value }]
  }
  if (await run(() => store.updateSection(props.pageId!, editRowId.value!, payload))) editRowId.value = null
}

async function duplicateRow(row: CmsPageSectionRow): Promise<void> {
  if (props.pageId == null) return
  await run(() => store.duplicateSection(props.pageId!, row.id))
}

async function move(row: CmsPageSectionRow, delta: number): Promise<void> {
  if (props.pageId == null) return
  const ordered = rows.value.map(entry => entry.id)
  const index = ordered.indexOf(row.id)
  const target = index + delta
  if (index < 0 || target < 0 || target >= ordered.length) return
  ordered.splice(target, 0, ordered.splice(index, 1)[0])
  await run(() => store.reorderSections(props.pageId!, ordered))
}

async function runDelete(): Promise<void> {
  const row = confirmDelete.value
  if (!row || props.pageId == null) return
  confirmRunning.value = true
  await run(() => store.removeSection(props.pageId!, row.id))
  confirmRunning.value = false
  confirmDelete.value = null
}

watch(
  () => props.show,
  visible => {
    if (!visible) return
    localError.value = ''
    editRowId.value = null
    resetAddForm()
    if (props.pageId != null) {
      void store.fetchPageDetail(props.pageId)
      void store.loadGlobalSections()
      void store.loadSectionTypes()
    }
  }
)
</script>

<template>
  <FormModal
    :show="show"
    :title="`Sections — ${store.detail?.title ?? ''}`"
    size="xl"
    @close="emit('close')"
  >
    <div class="space-y-6">
      <p v-if="localError" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">{{ localError }}</p>

      <!-- Composition rows (read from the page detail) -->
      <div class="space-y-3">
        <p class="text-sm font-semibold text-gray-700">Composition</p>
        <p v-if="rows.length === 0" class="text-sm text-gray-500">No sections yet — add one below.</p>
        <div
          v-for="(row, index) in rows"
          :key="row.id"
          class="border border-gray-200 rounded-lg p-3"
          :class="row.archived_at ? 'opacity-60' : ''"
        >
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex-1 min-w-[220px]">
              <p class="font-medium text-gray-900">
                {{ row.name }}
                <span
                  v-if="row.archived_at"
                  class="ml-2 px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600"
                >
                  Archived
                </span>
              </p>
              <p class="text-xs text-gray-500">
                {{ blockLabelOf(row) }}
                <span v-if="previewOf(row)"> — {{ previewOf(row) }}</span>
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button
                class="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50"
                :disabled="busy || index === 0"
                title="Move up"
                @click="move(row, -1)"
              >
                ↑
              </button>
              <button
                class="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50"
                :disabled="busy || index === rows.length - 1"
                title="Move down"
                @click="move(row, 1)"
              >
                ↓
              </button>
              <button
                class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
                @click="startEdit(row)"
              >
                Edit
              </button>
              <button
                class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
                :disabled="busy"
                @click="duplicateRow(row)"
              >
                Duplicate
              </button>
              <button
                class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
                @click="confirmDelete = row"
              >
                Delete
              </button>
            </div>
          </div>

          <!-- Row editor -->
          <div v-if="editRowId === row.id" class="mt-3 border-t border-gray-200 pt-3 space-y-3">
            <FormInput v-model="editForm.name" label="Section name" />
            <template v-if="row.global_section == null">
              <FormSelect
                v-model="editForm.blockType"
                label="Block type"
                :options="store.sectionTypeOptions"
                placeholder="Select a block type"
              />
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Block value (JSON object)</label>
                <textarea
                  v-model="editForm.valueJson"
                  rows="5"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
                ></textarea>
              </div>
            </template>
            <p v-else class="text-xs text-gray-500">
              This row points at global section #{{ row.global_section }}; edit the section itself to change its content.
            </p>
            <label class="flex items-center gap-2 text-sm text-gray-700">
              <input
                v-model="editForm.archived"
                type="checkbox"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              Archived (hidden from the rendered page)
            </label>
            <div class="flex gap-2">
              <button
                class="px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700 disabled:opacity-60"
                :disabled="busy"
                @click="saveEdit"
              >
                Save row
              </button>
              <button
                class="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50"
                @click="editRowId = null"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Add a row -->
      <div class="border-t border-gray-200 pt-4 space-y-3">
        <p class="text-sm font-semibold text-gray-700">Add section</p>
        <div class="flex gap-4">
          <label class="flex items-center gap-2 text-sm text-gray-700">
            <input v-model="addForm.mode" type="radio" value="inline" class="text-primary-600 focus:ring-primary-500" />
            Inline
          </label>
          <label class="flex items-center gap-2 text-sm text-gray-700">
            <input v-model="addForm.mode" type="radio" value="global" class="text-primary-600 focus:ring-primary-500" />
            Global section
          </label>
        </div>

        <FormInput v-model="addForm.name" label="Section name" placeholder="Hero" />

        <template v-if="addForm.mode === 'inline'">
          <FormSelect
            v-model="addForm.blockType"
            label="Block type"
            :options="store.sectionTypeOptions"
            placeholder="Select a block type"
          />
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Block value (JSON object)</label>
            <textarea
              v-model="addForm.valueJson"
              rows="5"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
            ></textarea>
          </div>
        </template>

        <template v-else>
          <FormSelect
            v-model="addForm.globalSectionId"
            label="Global section"
            :options="globalOptions"
            placeholder="Select a global section"
          />
          <button
            type="button"
            class="text-sm font-medium text-primary-700 hover:text-primary-800"
            @click="showGlobalCreate = !showGlobalCreate"
          >
            {{ showGlobalCreate ? 'Hide new global section form' : 'Create a new global section' }}
          </button>
          <div v-if="showGlobalCreate" class="border border-gray-200 rounded-lg p-3 space-y-3">
            <FormInput v-model="globalCreate.name" label="Global section name" placeholder="Homepage hero" />
            <FormSelect
              v-model="globalCreate.section_type"
              label="Section type"
              :options="store.sectionTypeOptions"
              placeholder="Select a section type"
            />
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Block value (JSON object)</label>
              <textarea
                v-model="globalCreate.valueJson"
                rows="4"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
              ></textarea>
            </div>
            <button
              type="button"
              class="px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700 disabled:opacity-60"
              :disabled="busy"
              @click="handleCreateGlobal"
            >
              Create global section
            </button>
          </div>
        </template>

        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
          :disabled="busy"
          @click="handleAdd"
        >
          Add section
        </button>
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
    title="Delete Section"
    message="Delete this section row from the page? This cannot be undone."
    confirm-text="Delete"
    variant="danger"
    @confirm="runDelete"
    @cancel="confirmDelete = null"
  />
</template>
