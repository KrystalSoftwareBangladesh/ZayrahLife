<script setup lang="ts">
import { ref, onMounted } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useAdminAttributeStore } from '@/stores/admin/attributeStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { Attribute, AttributeValue } from '@/api/types'
import ErrorState from '@/components/common/ErrorState.vue'

const attributeStore = useAdminAttributeStore()
// Permission seam (issue #123): attribute and value CRUD needs product permissions.
const { can } = useAdminPermissions()

const searchQuery = ref('')
const filterableFilter = ref<'' | 'true' | 'false'>('')
const groupFilter = ref('')
const searchTimeout = ref<number | null>(null)

const showAttributeModal = ref(false)
const editingAttribute = ref<Attribute | null>(null)
const attributeName = ref('')
const attributeGroup = ref('')
const attributeUnit = ref('')
const attributeFilterable = ref(true)
const attributeDisplayOrder = ref<number | ''>('')
const attributeFormError = ref('')

const showValueModal = ref(false)
const editingValue = ref<AttributeValue | null>(null)
const valueName = ref('')
const valueDisplayOrder = ref<number | ''>('')
const valueFormError = ref('')

const deleteTarget = ref<{ type: 'attribute' | 'value'; id: number; name: string } | null>(null)
const notice = ref('')

const attributeColumns = [
  { key: 'name', label: 'Attribute', width: '220px' },
  { key: 'group', label: 'Group', width: '140px' },
  { key: 'unit', label: 'Unit', width: '90px' },
  { key: 'is_filterable', label: 'Storefront filter', width: '130px' },
  { key: 'values_count', label: 'Values', width: '90px' },
  { key: 'display_order', label: 'Order', width: '80px' },
  { key: 'actions', label: 'Actions', width: '220px' }
]

const valueColumns = [
  { key: 'value', label: 'Value', width: '200px' },
  { key: 'slug', label: 'Slug', width: '160px' },
  { key: 'numeric_value', label: 'Numeric', width: '100px' },
  { key: 'display_order', label: 'Order', width: '80px' },
  { key: 'product_count', label: 'Products', width: '100px' },
  { key: 'actions', label: 'Actions', width: '180px' }
]

onMounted(() => {
  void attributeStore.fetchAttributes()
})

const applyFilters = () => {
  void attributeStore.fetchAttributes({
    search: searchQuery.value.trim() || undefined,
    is_filterable: filterableFilter.value === '' ? undefined : filterableFilter.value === 'true',
    group: groupFilter.value.trim() || undefined,
    page: 1
  })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(applyFilters, 400)
}

// Shared filter-bar convention: Clear appears whenever a filter is active.
const hasFilters = () => Boolean(searchQuery.value || filterableFilter.value || groupFilter.value.trim())

const clearFilters = () => {
  searchQuery.value = ''
  filterableFilter.value = ''
  groupFilter.value = ''
  applyFilters()
}

const openCreateAttribute = () => {
  editingAttribute.value = null
  attributeName.value = ''
  attributeGroup.value = ''
  attributeUnit.value = ''
  attributeFilterable.value = true
  attributeDisplayOrder.value = ''
  attributeFormError.value = ''
  showAttributeModal.value = true
}

const openEditAttribute = (attribute: Attribute, event?: Event) => {
  event?.stopPropagation()
  editingAttribute.value = attribute
  attributeName.value = attribute.name
  attributeGroup.value = attribute.group
  attributeUnit.value = attribute.unit
  attributeFilterable.value = attribute.is_filterable
  attributeDisplayOrder.value = attribute.display_order
  attributeFormError.value = ''
  showAttributeModal.value = true
}

const submitAttribute = async () => {
  const name = attributeName.value.trim()
  if (!name) {
    attributeFormError.value = 'Name is required.'
    return
  }

  const payload = {
    name,
    group: attributeGroup.value.trim(),
    unit: attributeUnit.value.trim(),
    is_filterable: attributeFilterable.value,
    display_order: attributeDisplayOrder.value === '' ? undefined : Number(attributeDisplayOrder.value)
  }

  const result = editingAttribute.value
    ? await attributeStore.updateAttribute(editingAttribute.value.id, payload)
    : await attributeStore.createAttribute(payload)

  if (result.success) {
    showAttributeModal.value = false
    notice.value = result.message || 'Attribute saved.'
  } else {
    attributeFormError.value = result.error || 'Failed to save the attribute.'
  }
}

const openCreateValue = () => {
  editingValue.value = null
  valueName.value = ''
  valueDisplayOrder.value = ''
  valueFormError.value = ''
  showValueModal.value = true
}

const openEditValue = (value: AttributeValue, event?: Event) => {
  event?.stopPropagation()
  editingValue.value = value
  valueName.value = value.value
  valueDisplayOrder.value = value.display_order
  valueFormError.value = ''
  showValueModal.value = true
}

const submitValue = async () => {
  const value = valueName.value.trim()
  if (!value) {
    valueFormError.value = 'Value is required.'
    return
  }

  const result = editingValue.value
    ? await attributeStore.updateValue(editingValue.value.id, {
        value,
        display_order: valueDisplayOrder.value === '' ? undefined : Number(valueDisplayOrder.value)
      })
    : await attributeStore.createValue({
        attribute: attributeStore.selectedAttributeId ?? 0,
        value
      })

  if (result.success) {
    showValueModal.value = false
    notice.value = result.message || 'Value saved.'
  } else {
    valueFormError.value = result.error || 'Failed to save the value.'
  }
}

const requestDelete = (type: 'attribute' | 'value', id: number, name: string, event?: Event) => {
  event?.stopPropagation()
  notice.value = ''
  deleteTarget.value = { type, id, name }
}

const runDelete = async () => {
  if (!deleteTarget.value) return
  const { type, id } = deleteTarget.value
  deleteTarget.value = null

  const result = type === 'attribute'
    ? await attributeStore.deleteAttribute(id)
    : await attributeStore.deleteValue(id)

  if (result.success) {
    notice.value = result.message || 'Deleted.'
  } else {
    // The API refuses deletes while products use the value/attribute;
    // its message is surfaced below the tables.
    notice.value = ''
  }
}

const selectRow = (attribute: Attribute) => {
  notice.value = ''
  attributeStore.selectAttribute(attribute)
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Attributes</h1>
        <p class="text-gray-500 mt-1">
          Product attributes and their values — the filterable ones power the storefront
          catalog facets (<code class="text-xs">products/attribute-facets/</code>).
        </p>
      </div>
      <button
        v-if="can(ADMIN_PERMISSIONS.addAttribute)"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
        @click="openCreateAttribute"
      >
        New attribute
      </button>
    </div>

    <ErrorState
      v-if="attributeStore.error"
      :message="attributeStore.error"
      @retry="attributeStore.fetchAttributes()"
    />
    <ErrorState
      v-if="attributeStore.valuesError"
      :message="attributeStore.valuesError"
      :retryable="false"
    />
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-model="searchQuery"
            placeholder="Search name or group..."
            @input="handleSearch"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Storefront filter</label>
          <select
            v-model="filterableFilter"
            class="w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            @change="applyFilters"
          >
            <option value="">All</option>
            <option value="true">Filterable</option>
            <option value="false">Not filterable</option>
          </select>
        </div>
        <div class="flex-1 min-w-[160px] max-w-xs">
          <FormInput
            v-model="groupFilter"
            placeholder="Filter by group..."
            @input="handleSearch"
          />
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
          {{ attributeStore.pagination.count }} attributes
        </div>
      </div>
    </div>

    <DataTable
      :columns="attributeColumns"
      :data="attributeStore.attributes"
      :loading="attributeStore.loading"
      @row-click="selectRow"
    >
      <template #name="{ row }">
        <div>
          <p class="font-medium" :class="row.id === attributeStore.selectedAttributeId ? 'text-primary-700' : ''">
            {{ row.name }}
          </p>
          <p class="text-xs text-gray-400">{{ row.slug }}</p>
        </div>
      </template>
      <template #group="{ row }">
        {{ row.group || '—' }}
      </template>
      <template #unit="{ row }">
        {{ row.unit || '—' }}
      </template>
      <template #is_filterable="{ row }">
        <span
          class="px-2 py-0.5 text-xs font-medium rounded-full"
          :class="row.is_filterable ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'"
        >
          {{ row.is_filterable ? 'Filterable' : 'Hidden' }}
        </span>
      </template>
      <template #actions="{ row }">
        <div class="flex items-center gap-2" @click.stop>
          <button
            class="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
            @click="selectRow(row)"
          >
            Values
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeAttribute)"
            class="px-3 py-1 text-xs font-medium text-primary-700 bg-primary-50 rounded hover:bg-primary-100"
            @click="openEditAttribute(row)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteAttribute)"
            class="px-3 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete('attribute', row.id, row.name)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <div v-if="attributeStore.pagination.count > attributeStore.pagination.pageSize" class="flex justify-center gap-2">
      <button
        :disabled="!attributeStore.pagination.hasPrevious"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="attributeStore.setAttributePage(attributeStore.pagination.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">
        Page {{ attributeStore.pagination.page }} of {{ Math.ceil(attributeStore.pagination.count / attributeStore.pagination.pageSize) }}
      </span>
      <button
        :disabled="!attributeStore.pagination.hasNext"
        class="px-3 py-1 border rounded disabled:opacity-50"
        @click="attributeStore.setAttributePage(attributeStore.pagination.page + 1)"
      >
        Next
      </button>
    </div>

    <div v-if="attributeStore.selectedAttributeId" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-gray-900">
            Values
            <span class="text-gray-500 font-normal">of the selected attribute</span>
          </h2>
          <p class="text-sm text-gray-500">
            {{ attributeStore.valuesPagination.count }} values · deletes are refused while an active product uses a value
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button
            class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            @click="attributeStore.clearSelection()"
          >
            Close
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.addAttributeValue)"
            class="px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
            @click="openCreateValue"
          >
            New value
          </button>
        </div>
      </div>

      <DataTable
        :columns="valueColumns"
        :data="attributeStore.values"
        :loading="attributeStore.valuesLoading"
      >
        <template #value="{ row }">
          <span class="font-medium">{{ row.value }}</span>
        </template>
        <template #slug="{ row }">
          <span class="text-xs text-gray-400">{{ row.slug }}</span>
        </template>
        <template #numeric_value="{ row }">
          {{ row.numeric_value ?? '—' }}
        </template>
        <template #actions="{ row }">
          <div class="flex items-center gap-2" @click.stop>
            <button
              v-if="can(ADMIN_PERMISSIONS.changeAttributeValue)"
              class="px-3 py-1 text-xs font-medium text-primary-700 bg-primary-50 rounded hover:bg-primary-100"
              @click="openEditValue(row)"
            >
              Edit
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.deleteAttributeValue)"
              class="px-3 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
              @click="requestDelete('value', row.id, row.value)"
            >
              Delete
            </button>
          </div>
        </template>
      </DataTable>

      <div v-if="attributeStore.valuesPagination.count > attributeStore.valuesPagination.pageSize" class="flex justify-center gap-2">
        <button
          :disabled="!attributeStore.valuesPagination.hasPrevious"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="attributeStore.setValuePage(attributeStore.valuesPagination.page - 1)"
        >
          Previous
        </button>
        <span class="px-3 py-1">
          Page {{ attributeStore.valuesPagination.page }} of {{ Math.ceil(attributeStore.valuesPagination.count / attributeStore.valuesPagination.pageSize) }}
        </span>
        <button
          :disabled="!attributeStore.valuesPagination.hasNext"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="attributeStore.setValuePage(attributeStore.valuesPagination.page + 1)"
        >
          Next
        </button>
      </div>
    </div>

    <FormModal
      :show="showAttributeModal"
      :title="editingAttribute ? 'Edit Attribute' : 'New Attribute'"
      @close="showAttributeModal = false"
      @submit="submitAttribute"
    >
      <div class="space-y-4">
        <FormInput v-model="attributeName" label="Name" placeholder="e.g. RAM Type" />
        <div class="grid grid-cols-2 gap-4">
          <FormInput v-model="attributeGroup" label="Group" placeholder="e.g. Memory" />
          <FormInput v-model="attributeUnit" label="Unit" placeholder="e.g. GB" />
        </div>
        <div class="grid grid-cols-2 gap-4">
          <FormInput
            v-model="attributeDisplayOrder"
            label="Display order"
            type="number"
            placeholder="1"
          />
          <label class="flex items-center gap-2 text-sm text-gray-700 mt-6">
            <input v-model="attributeFilterable" type="checkbox" class="rounded border-gray-300" />
            Offer as a storefront filter
          </label>
        </div>
        <p v-if="attributeFormError" class="text-sm text-red-600">{{ attributeFormError }}</p>
      </div>
    </FormModal>

    <FormModal
      :show="showValueModal"
      :title="editingValue ? 'Edit Value' : 'New Value'"
      @close="showValueModal = false"
      @submit="submitValue"
    >
      <div class="space-y-4">
        <FormInput v-model="valueName" label="Value" placeholder="e.g. DDR5" />
        <FormInput
          v-if="editingValue"
          v-model="valueDisplayOrder"
          label="Display order"
          type="number"
          placeholder="1"
        />
        <p v-else class="text-xs text-gray-500">
          Creating is get-or-create: a value that already exists (ignoring case, spaces and
          hyphens) is returned instead of duplicated.
        </p>
        <p v-if="valueFormError" class="text-sm text-red-600">{{ valueFormError }}</p>
      </div>
    </FormModal>

    <ConfirmModal
      :show="!!deleteTarget"
      :title="deleteTarget?.type === 'attribute' ? 'Delete Attribute' : 'Delete Value'"
      :message="deleteTarget?.type === 'attribute'
        ? `Delete “${deleteTarget?.name}” and its values? The delete is refused while an active product uses one of them.`
        : `Delete “${deleteTarget?.name}”? The delete is refused while an active product uses it.`"
      confirm-text="Delete"
      variant="danger"
      @confirm="runDelete"
      @cancel="deleteTarget = null"
    />
  </div>
</template>
