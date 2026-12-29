<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import { formatMoney } from '@/utils/format'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useShippingStore } from '@/stores/admin/shippingStore'
import type {
  ShippingMethod,
  ShippingMethodRequest,
  ShippingRate,
  ShippingRateRequest,
  ShippingZone,
  ShippingZoneRequest
} from '@/api/types'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

type ShippingTab = 'zones' | 'methods' | 'rates'
type ZoneOrMethod = 'zone' | 'method'
type ZoneOrMethodRow = ShippingZone | ShippingMethod

const shippingStore = useShippingStore()
// Permission seam (issue #170): each collection is its own model quartet.
const { can } = useAdminPermissions()
const canCreate = computed(() => {
  if (activeTab.value === 'zones') return can(ADMIN_PERMISSIONS.addShippingZone)
  if (activeTab.value === 'methods') return can(ADMIN_PERMISSIONS.addShippingMethod)
  return can(ADMIN_PERMISSIONS.addShippingRate)
})

const activeTab = ref<ShippingTab>('zones')
const searchByTab = reactive<Record<ShippingTab, string>>({ zones: '', methods: '', rates: '' })

const showFormModal = ref(false)
const editingKind = ref<ZoneOrMethod>('zone')
const selectedEntity = ref<ZoneOrMethodRow | null>(null)
const submitting = ref(false)
const formError = ref('')

const showRateModal = ref(false)
const selectedRate = ref<ShippingRate | null>(null)

const deleteKind = ref<ShippingTab | null>(null)
const deleteTarget = ref<ZoneOrMethodRow | ShippingRate | null>(null)
const deleteRunning = ref(false)
const actionError = ref('')
const notice = ref('')

const form = reactive({
  name: '',
  code: '',
  description: '',
  isDefault: false,
  isActive: true,
  displayOrder: 0
})

const rateForm = reactive({
  zoneId: '' as string | number,
  methodId: '' as string | number,
  baseCharge: '0',
  threshold: '',
  isActive: true
})

const tabs: Array<{ key: ShippingTab; label: string }> = [
  { key: 'zones', label: 'Delivery Areas' },
  { key: 'methods', label: 'Delivery Methods' },
  { key: 'rates', label: 'Rates' }
]

const zoneColumns = [
  { key: 'name', label: 'Name', width: '220px' },
  { key: 'code', label: 'Code', width: '140px' },
  { key: 'is_default', label: 'Default', width: '110px' },
  { key: 'status', label: 'Status', width: '110px' },
  { key: 'display_order', label: 'Order', width: '90px' },
  { key: 'actions', label: 'Actions', width: '160px' }
]

const methodColumns = [
  { key: 'name', label: 'Name', width: '220px' },
  { key: 'code', label: 'Code', width: '140px' },
  { key: 'status', label: 'Status', width: '110px' },
  { key: 'display_order', label: 'Order', width: '90px' },
  { key: 'actions', label: 'Actions', width: '160px' }
]

const rateColumns = [
  { key: 'zone_name', label: 'Delivery Area', width: '200px' },
  { key: 'method_name', label: 'Delivery Method', width: '200px' },
  { key: 'base_charge', label: 'Base Charge', width: '130px' },
  { key: 'free_shipping_threshold', label: 'Free Over', width: '130px' },
  { key: 'status', label: 'Status', width: '110px' },
  { key: 'actions', label: 'Actions', width: '160px' }
]

const isCreate = computed(() => selectedEntity.value === null)
const formTitle = computed(() => {
  const noun = editingKind.value === 'zone' ? 'Delivery Area' : 'Delivery Method'
  return isCreate.value ? `Add ${noun}` : `Edit ${noun}`
})
const rateFormTitle = computed(() => (selectedRate.value === null ? 'Add Rate' : 'Edit Rate'))

/** Client-side search: the lists expose no `search`/`ordering` filters. */
function matchesSearch(row: Record<string, unknown>, search: string): boolean {
  const needle = search.trim().toLowerCase()
  if (!needle) return true
  return [row.name, row.code, row.zone_name, row.method_name]
    .some(value => typeof value === 'string' && value.toLowerCase().includes(needle))
}

const filteredZones = computed(() =>
  shippingStore.zones.filter(row => matchesSearch(row as unknown as Record<string, unknown>, searchByTab.zones))
)
const filteredMethods = computed(() =>
  shippingStore.methods.filter(row => matchesSearch(row as unknown as Record<string, unknown>, searchByTab.methods))
)
const filteredRates = computed(() =>
  shippingStore.rates.filter(row => matchesSearch(row as unknown as Record<string, unknown>, searchByTab.rates))
)

const zoneOptions = computed(() => shippingStore.zones.map(zone => ({ value: zone.id, label: zone.name })))
const methodOptions = computed(() => shippingStore.methods.map(method => ({ value: method.id, label: method.name })))

onMounted(() => {
  void shippingStore.fetchAll()
})

watch(() => showFormModal.value, open => {
  if (!open) return
  const source = selectedEntity.value
  form.name = source?.name ?? ''
  form.code = source?.code ?? ''
  form.description = source?.description ?? ''
  form.isDefault = editingKind.value === 'zone'
    ? ((source as ShippingZone | null)?.is_default ?? false)
    : false
  form.isActive = source?.is_active ?? true
  form.displayOrder = source?.display_order ?? 0
  formError.value = ''
})

watch(() => showRateModal.value, open => {
  if (!open) return
  rateForm.zoneId = selectedRate.value?.zone ?? ''
  rateForm.methodId = selectedRate.value?.method ?? ''
  rateForm.baseCharge = String(selectedRate.value?.base_charge ?? '0')
  rateForm.threshold = selectedRate.value?.free_shipping_threshold != null
    ? String(selectedRate.value.free_shipping_threshold)
    : ''
  rateForm.isActive = selectedRate.value?.is_active ?? true
  formError.value = ''
})

const money = (value: string | number | null): string =>
  value == null ? '—' : formatMoney(value)

const openCreate = (kind: ZoneOrMethod) => {
  editingKind.value = kind
  selectedEntity.value = null
  actionError.value = ''
  notice.value = ''
  showFormModal.value = true
}

const openEdit = (kind: ZoneOrMethod, row: ZoneOrMethodRow, event?: Event) => {
  event?.stopPropagation()
  editingKind.value = kind
  selectedEntity.value = row
  actionError.value = ''
  notice.value = ''
  showFormModal.value = true
}

const submitEntity = async () => {
  formError.value = ''
  if (!form.name.trim()) {
    formError.value = 'The name is required.'
    return
  }
  if (!form.code.trim()) {
    formError.value = 'The code is required.'
    return
  }

  submitting.value = true
  const id = selectedEntity.value?.id ?? null
  const result = editingKind.value === 'zone'
    ? await shippingStore.saveZone(id, {
        name: form.name.trim(),
        code: form.code.trim(),
        description: form.description.trim(),
        is_default: form.isDefault,
        is_active: form.isActive,
        display_order: Number(form.displayOrder) || 0
      } satisfies ShippingZoneRequest)
    : await shippingStore.saveMethod(id, {
        name: form.name.trim(),
        code: form.code.trim(),
        description: form.description.trim(),
        is_active: form.isActive,
        display_order: Number(form.displayOrder) || 0
      } satisfies ShippingMethodRequest)
  submitting.value = false

  if (result.success) {
    showFormModal.value = false
    notice.value = `${editingKind.value === 'zone' ? 'Delivery area' : 'Delivery method'} saved.`
  } else {
    formError.value = result.error || 'Failed to save'
  }
}

const openRateCreate = () => {
  selectedRate.value = null
  actionError.value = ''
  notice.value = ''
  showRateModal.value = true
}

const openRateEdit = (rate: ShippingRate, event?: Event) => {
  event?.stopPropagation()
  selectedRate.value = rate
  actionError.value = ''
  notice.value = ''
  showRateModal.value = true
}

const submitRate = async () => {
  formError.value = ''
  const zoneId = Number(rateForm.zoneId)
  const methodId = Number(rateForm.methodId)
  const baseCharge = Number(rateForm.baseCharge)
  const threshold = rateForm.threshold.trim() === '' ? null : Number(rateForm.threshold)

  if (!Number.isInteger(zoneId) || zoneId <= 0) {
    formError.value = 'Pick a delivery area.'
    return
  }
  if (!Number.isInteger(methodId) || methodId <= 0) {
    formError.value = 'Pick a delivery method.'
    return
  }
  if (!Number.isFinite(baseCharge) || baseCharge < 0) {
    formError.value = 'The base charge must be 0 or more.'
    return
  }
  if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0)) {
    formError.value = 'The free-shipping threshold must be empty, 0 or more.'
    return
  }

  submitting.value = true
  const payload: ShippingRateRequest = {
    zone: zoneId,
    method: methodId,
    base_charge: baseCharge,
    free_shipping_threshold: threshold,
    is_active: rateForm.isActive
  }
  const result = selectedRate.value
    ? await shippingStore.saveRate(selectedRate.value.id, payload)
    : await shippingStore.saveRate(null, payload)
  submitting.value = false

  if (result.success) {
    showRateModal.value = false
    notice.value = 'Rate saved.'
  } else {
    formError.value = result.error || 'Failed to save the rate'
  }
}

const requestDelete = (kind: ShippingTab, row: ZoneOrMethodRow | ShippingRate, event?: Event) => {
  event?.stopPropagation()
  actionError.value = ''
  deleteKind.value = kind
  deleteTarget.value = row
}

const deleteLabel = computed(() => {
  const target = deleteTarget.value
  if (!target) return ''
  return 'zone_name' in target ? `${target.zone_name} / ${target.method_name}` : target.name
})

const runDelete = async () => {
  if (!deleteTarget.value || deleteRunning.value || !deleteKind.value) return
  deleteRunning.value = true
  const id = deleteTarget.value.id
  const result = deleteKind.value === 'zones'
    ? await shippingStore.removeZone(id)
    : deleteKind.value === 'methods'
      ? await shippingStore.removeMethod(id)
      : await shippingStore.removeRate(id)
  deleteRunning.value = false
  deleteTarget.value = null
  deleteKind.value = null
  if (result.success) notice.value = 'Removed.'
  else actionError.value = result.error || 'Failed to remove'
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Shipping</h1>
        <p class="text-gray-500 mt-1">
          Delivery areas, delivery methods and the rates checkout charges per area
        </p>
      </div>
      <button
        v-if="canCreate"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
        @click="activeTab === 'rates' ? openRateCreate() : openCreate(activeTab === 'zones' ? 'zone' : 'method')"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        {{ activeTab === 'rates' ? 'Add Rate' : activeTab === 'zones' ? 'Add Delivery Area' : 'Add Delivery Method' }}
      </button>
    </div>

    <ErrorState
      v-if="shippingStore.error || actionError"
      :message="actionError || shippingStore.error || ''"
      @retry="shippingStore.fetchAll()"
    />
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="border-b border-gray-200">
      <nav class="flex gap-6">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="pb-3 text-sm font-medium border-b-2 transition-colors"
          :class="activeTab === tab.key
            ? 'border-primary-600 text-primary-700'
            : 'border-transparent text-gray-500 hover:text-gray-700'"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </nav>
    </div>

    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex-1 min-w-[200px] max-w-md">
          <FormInput
            v-if="activeTab === 'zones'"
            v-model="searchByTab.zones"
            placeholder="Search delivery areas..."
          />
          <FormInput
            v-else-if="activeTab === 'methods'"
            v-model="searchByTab.methods"
            placeholder="Search delivery methods..."
          />
          <FormInput
            v-else
            v-model="searchByTab.rates"
            placeholder="Search rates by area or method..."
          />
        </div>
        <div class="text-sm text-gray-500 ml-auto">
          <template v-if="activeTab === 'zones'">{{ filteredZones.length }} delivery areas</template>
          <template v-else-if="activeTab === 'methods'">{{ filteredMethods.length }} delivery methods</template>
          <template v-else>{{ filteredRates.length }} rates</template>
        </div>
      </div>
    </div>

    <!-- Delivery areas -->
    <DataTable
      v-if="activeTab === 'zones'"
      :columns="zoneColumns"
      :data="filteredZones"
      :loading="shippingStore.loading"
    >
      <template #name="{ row }">
        <p class="font-medium text-gray-900">{{ row.name }}</p>
      </template>
      <template #code="{ row }">
        <span class="font-mono text-xs">{{ row.code }}</span>
      </template>
      <template #is_default="{ row }">
        <span v-if="row.is_default" class="px-2 py-0.5 text-xs font-medium rounded-full bg-gold-100 text-gold-700">Default</span>
        <span v-else class="text-gray-400">—</span>
      </template>
      <template #status="{ row }">
        <span
          class="px-2 py-0.5 text-xs font-medium rounded-full"
          :class="row.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
        >
          {{ row.is_active ? 'Active' : 'Inactive' }}
        </span>
      </template>
      <template #display_order="{ row }">
        {{ row.display_order }}
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeShippingZone)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEdit('zone', row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteShippingZone)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete('zones', row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <!-- Delivery methods -->
    <DataTable
      v-else-if="activeTab === 'methods'"
      :columns="methodColumns"
      :data="filteredMethods"
      :loading="shippingStore.loading"
    >
      <template #name="{ row }">
        <p class="font-medium text-gray-900">{{ row.name }}</p>
      </template>
      <template #code="{ row }">
        <span class="font-mono text-xs">{{ row.code }}</span>
      </template>
      <template #status="{ row }">
        <span
          class="px-2 py-0.5 text-xs font-medium rounded-full"
          :class="row.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
        >
          {{ row.is_active ? 'Active' : 'Inactive' }}
        </span>
      </template>
      <template #display_order="{ row }">
        {{ row.display_order }}
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeShippingMethod)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openEdit('method', row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteShippingMethod)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete('methods', row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <!-- Rates -->
    <DataTable
      v-else
      :columns="rateColumns"
      :data="filteredRates"
      :loading="shippingStore.loading"
    >
      <template #zone_name="{ row }">
        <p class="font-medium text-gray-900">{{ row.zone_name }}</p>
      </template>
      <template #method_name="{ row }">
        <p class="text-gray-700">{{ row.method_name }}</p>
      </template>
      <template #base_charge="{ row }">
        {{ money(row.base_charge) }}
      </template>
      <template #free_shipping_threshold="{ row }">
        {{ row.free_shipping_threshold != null ? money(row.free_shipping_threshold) : '—' }}
      </template>
      <template #status="{ row }">
        <span
          class="px-2 py-0.5 text-xs font-medium rounded-full"
          :class="row.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
        >
          {{ row.is_active ? 'Active' : 'Inactive' }}
        </span>
      </template>
      <template #actions="{ row }">
        <div class="flex flex-wrap items-center gap-1.5" @click.stop>
          <button
            v-if="can(ADMIN_PERMISSIONS.changeShippingRate)"
            class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="openRateEdit(row, $event)"
          >
            Edit
          </button>
          <button
            v-if="can(ADMIN_PERMISSIONS.deleteShippingRate)"
            class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
            @click="requestDelete('rates', row, $event)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <!-- Zone / method form -->
    <FormModal
      :show="showFormModal"
      :title="formTitle"
      @close="showFormModal = false"
      @submit="submitEntity"
    >
      <div class="space-y-4">
        <FormInput v-model="form.name" label="Name" placeholder="e.g. Inside Dhaka" />
        <FormInput v-model="form.code" label="Code" placeholder="e.g. DHAKA_IN" />
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
          <textarea
            v-model="form.description"
            rows="3"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="Shown to customers on the address form"
          ></textarea>
        </div>
        <FormInput v-model.number="form.displayOrder" label="Display order" type="number" min="0" />
        <label v-if="editingKind === 'zone'" class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="form.isDefault"
            type="checkbox"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          Default delivery area (addresses without a zone fall back to this)
        </label>
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="form.isActive"
            type="checkbox"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          Active
        </label>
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
          :disabled="submitting"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
        >
          {{ submitting ? 'Saving...' : 'Save' }}
        </button>
      </template>
    </FormModal>

    <!-- Rate form -->
    <FormModal
      :show="showRateModal"
      :title="rateFormTitle"
      @close="showRateModal = false"
      @submit="submitRate"
    >
      <div class="space-y-4">
        <FormSelect
          v-model="rateForm.zoneId"
          label="Delivery Area"
          :options="zoneOptions"
          placeholder="Pick a delivery area"
        />
        <FormSelect
          v-model="rateForm.methodId"
          label="Delivery Method"
          :options="methodOptions"
          placeholder="Pick a delivery method"
        />
        <FormInput v-model="rateForm.baseCharge" label="Base Charge (BDT)" type="number" min="0" step="0.01" />
        <FormInput
          v-model="rateForm.threshold"
          label="Free Shipping Over (BDT, optional)"
          type="number"
          min="0"
          step="0.01"
          placeholder="Leave empty for no free-shipping rule"
        />
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input
            v-model="rateForm.isActive"
            type="checkbox"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          Active (only one active rate per area and method is allowed)
        </label>
        <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
      </div>

      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showRateModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
        >
          {{ submitting ? 'Saving...' : 'Save' }}
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="!!deleteTarget"
      title="Remove"
      :message="deleteTarget ? `Remove ${deleteLabel}?` : ''"
      confirm-text="Remove"
      variant="danger"
      @confirm="runDelete"
      @cancel="deleteTarget = null"
    />
  </div>
</template>
