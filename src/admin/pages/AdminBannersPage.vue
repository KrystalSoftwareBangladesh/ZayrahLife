<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import DataTable from '@/components/admin/DataTable.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormModal from '@/components/admin/FormModal.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useBannerStore } from '@/stores/admin/bannerStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { Banner, BannerPlacement, BannerPlacementRequest, BannerReorderItem } from '@/api/types'

/**
 * Banners & placements admin (issue #174): banner CRUD with multipart
 * image/mobile_image upload and preview, per-placement reorder
 * (`POST /banners/reorder/`), placements CRUD and the available-banners
 * view the campaign picker links from. Writes are multipart via
 * `http.postForm` (`bannersApi.create`/`update`).
 */

type TabKey = 'banners' | 'placements' | 'available'

const bannerStore = useBannerStore()
// Permission seam (issue #170/#174): banner writes gate on the verified
// banner_api codenames (the backend itself is IsAuthenticated-only here).
const { can } = useAdminPermissions()

const activeTab = ref<TabKey>('banners')
const tabs: Array<{ key: TabKey; label: string }> = [
  { key: 'banners', label: 'Banners' },
  { key: 'placements', label: 'Placements' },
  { key: 'available', label: 'Available (campaign picker)' }
]

// ── Banner list filters ────────────────────────────────────────
const searchQuery = ref('')
const placementFilter = ref('')
const activeFilter = ref('')
const searchTimeout = ref<number | null>(null)

const placementOptions = computed(() => [
  { value: '', label: 'All Placements' },
  ...bannerStore.placements.map(placement => ({ value: String(placement.id), label: placement.name }))
])

const activeOptions = [
  { value: '', label: 'Any status' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' }
]

const hasFilters = () => Boolean(searchQuery.value || placementFilter.value || activeFilter.value)

const buildFilters = () => ({
  search: searchQuery.value.trim() || undefined,
  placement: placementFilter.value ? Number(placementFilter.value) : undefined,
  is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true'
})

const fetchBannerList = (page = 1) => {
  void bannerStore.fetchBanners({ ...buildFilters(), page })
}

const handleSearch = () => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  searchTimeout.value = window.setTimeout(() => fetchBannerList(1), 400)
}

const clearFilters = () => {
  searchQuery.value = ''
  placementFilter.value = ''
  activeFilter.value = ''
  fetchBannerList(1)
}

// ── Banner create/edit form ────────────────────────────────────
interface BannerFormState {
  placement: string
  title: string
  subtitle: string
  cta_text: string
  cta_url: string
  display_order: string
  is_active: boolean
  start_at: string
  end_at: string
  image: File | null
  mobile_image: File | null
}

const emptyBannerForm = (): BannerFormState => ({
  placement: '',
  title: '',
  subtitle: '',
  cta_text: '',
  cta_url: '',
  display_order: '',
  is_active: true,
  start_at: '',
  end_at: '',
  image: null,
  mobile_image: null
})

const showBannerModal = ref(false)
const editingBanner = ref<Banner | null>(null)
const bannerForm = ref<BannerFormState>(emptyBannerForm())
const bannerFormError = ref('')
const submitting = ref(false)
const imagePreview = ref<string | null>(null)
const mobileImagePreview = ref<string | null>(null)

const bannerModalTitle = computed(() =>
  editingBanner.value ? `Edit banner — ${editingBanner.value.title}` : 'New banner'
)

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromDatetimeLocalValue(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const openBannerCreate = () => {
  editingBanner.value = null
  bannerForm.value = emptyBannerForm()
  bannerFormError.value = ''
  imagePreview.value = null
  mobileImagePreview.value = null
  showBannerModal.value = true
}

const openBannerEdit = (banner: Banner, _event?: Event) => {
  editingBanner.value = banner
  bannerForm.value = {
    placement: String(banner.placement),
    title: banner.title,
    subtitle: banner.subtitle,
    cta_text: banner.cta_text,
    cta_url: banner.cta_url,
    display_order: String(banner.display_order),
    is_active: banner.is_active,
    start_at: toDatetimeLocalValue(banner.start_at),
    end_at: toDatetimeLocalValue(banner.end_at),
    image: null,
    mobile_image: null
  }
  bannerFormError.value = ''
  imagePreview.value = banner.image
  mobileImagePreview.value = banner.mobile_image
  showBannerModal.value = true
}

const onImageChange = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  bannerForm.value.image = file
  imagePreview.value = file ? URL.createObjectURL(file) : editingBanner.value?.image ?? null
}

const onMobileImageChange = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  bannerForm.value.mobile_image = file
  mobileImagePreview.value = file ? URL.createObjectURL(file) : editingBanner.value?.mobile_image ?? null
}

const submitBanner = async () => {
  bannerFormError.value = ''
  const form = bannerForm.value
  if (!editingBanner.value && !form.placement) {
    bannerFormError.value = 'Choose the placement this banner belongs to.'
    return
  }
  if (!editingBanner.value && !form.image) {
    bannerFormError.value = 'Choose the banner image (required).'
    return
  }
  const startAt = fromDatetimeLocalValue(form.start_at)
  const endAt = fromDatetimeLocalValue(form.end_at)
  if (startAt && endAt && startAt > endAt) {
    bannerFormError.value = 'The display window must start before it ends.'
    return
  }

  submitting.value = true
  const common = {
    title: form.title.trim(),
    subtitle: form.subtitle.trim(),
    cta_text: form.cta_text.trim(),
    cta_url: form.cta_url.trim(),
    display_order: form.display_order === '' ? undefined : Number(form.display_order),
    is_active: form.is_active,
    start_at: startAt,
    end_at: endAt
  }
  const result = editingBanner.value
    ? await bannerStore.saveBanner(editingBanner.value.id, {
        ...common,
        placement: form.placement ? Number(form.placement) : undefined,
        image: form.image ?? undefined,
        mobile_image: form.mobile_image ?? undefined
      })
    : await bannerStore.saveBanner(null, {
        ...common,
        placement: Number(form.placement),
        image: form.image as File
      })
  submitting.value = false

  if (!result.success) {
    bannerFormError.value = result.error || 'Failed to save the banner'
    return
  }
  showBannerModal.value = false
}

// ── Banner delete ──────────────────────────────────────────────
const bannerToDelete = ref<Banner | null>(null)
const deleteError = ref('')

const runBannerDelete = async () => {
  const target = bannerToDelete.value
  if (!target) return
  const result = await bannerStore.removeBanner(target.id)
  bannerToDelete.value = null
  if (!result.success) deleteError.value = result.error || 'Failed to delete the banner'
}

// ── Per-placement reorder ──────────────────────────────────────
const showReorderModal = ref(false)
const reorderPlacementId = ref<number | null>(null)
const reorderRows = ref<Banner[]>([])
const reorderError = ref('')
const reorderSaving = ref(false)

const openReorder = async (placementId: number, _event?: Event) => {
  reorderPlacementId.value = placementId
  reorderError.value = ''
  reorderRows.value = await bannerStore.fetchPlacementBanners(placementId)
  showReorderModal.value = true
}

const moveReorderRow = (index: number, delta: number) => {
  const target = index + delta
  if (target < 0 || target >= reorderRows.value.length) return
  const rows = [...reorderRows.value]
  const [row] = rows.splice(index, 1)
  rows.splice(target, 0, row)
  reorderRows.value = rows
}

const submitReorder = async () => {
  const placementId = reorderPlacementId.value
  if (placementId === null) return
  const items: BannerReorderItem[] = reorderRows.value.map((row, index) => ({
    id: row.id,
    display_order: index + 1
  }))
  reorderSaving.value = true
  const result = await bannerStore.reorder(placementId, items)
  reorderSaving.value = false
  if (!result.success) {
    reorderError.value = result.error || 'Failed to save the banner order'
    return
  }
  showReorderModal.value = false
}

// ── Placements CRUD ────────────────────────────────────────────
interface PlacementFormState {
  name: string
  code: string
  description: string
  is_active: boolean
}

const showPlacementModal = ref(false)
const editingPlacement = ref<BannerPlacement | null>(null)
const placementForm = ref<PlacementFormState>({ name: '', code: '', description: '', is_active: true })
const placementFormError = ref('')

const openPlacementCreate = () => {
  editingPlacement.value = null
  placementForm.value = { name: '', code: '', description: '', is_active: true }
  placementFormError.value = ''
  showPlacementModal.value = true
}

const openPlacementEdit = (placement: BannerPlacement, _event?: Event) => {
  editingPlacement.value = placement
  placementForm.value = {
    name: placement.name,
    code: placement.code,
    description: placement.description,
    is_active: placement.is_active
  }
  placementFormError.value = ''
  showPlacementModal.value = true
}

const submitPlacement = async () => {
  placementFormError.value = ''
  const form = placementForm.value
  if (!form.name.trim() || !form.code.trim()) {
    placementFormError.value = 'Name and code are both required.'
    return
  }
  const payload: BannerPlacementRequest = {
    name: form.name.trim(),
    code: form.code.trim(),
    description: form.description.trim(),
    is_active: form.is_active
  }
  submitting.value = true
  const result = await bannerStore.savePlacement(editingPlacement.value?.id ?? null, payload)
  submitting.value = false
  if (!result.success) {
    placementFormError.value = result.error || 'Failed to save the placement'
    return
  }
  showPlacementModal.value = false
}

const placementToDelete = ref<BannerPlacement | null>(null)

const runPlacementDelete = async () => {
  const target = placementToDelete.value
  if (!target) return
  const result = await bannerStore.removePlacement(target.id)
  placementToDelete.value = null
  if (!result.success) deleteError.value = result.error || 'Failed to delete the placement'
}

// ── Shared formatting ──────────────────────────────────────────
const formatDateTime = (value: string | null): string => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

const windowLabel = (banner: Banner): string => {
  const start = banner.start_at ? formatDateTime(banner.start_at) : null
  const end = banner.end_at ? formatDateTime(banner.end_at) : null
  if (!start && !end) return 'Always'
  return `${start ?? '…'} → ${end ?? '…'}`
}

const bannerColumns = [
  { key: 'image', label: 'Image', width: '80px' },
  { key: 'title', label: 'Banner' },
  { key: 'placement', label: 'Placement', width: '160px' },
  { key: 'display_order', label: 'Order', width: '70px' },
  { key: 'is_active', label: 'Status', width: '110px' },
  { key: 'window', label: 'Display window' },
  { key: 'actions', label: 'Actions', width: '220px' }
]

const placementColumns = [
  { key: 'name', label: 'Name' },
  { key: 'code', label: 'Code', width: '160px' },
  { key: 'description', label: 'Description' },
  { key: 'is_active', label: 'Status', width: '110px' },
  { key: 'actions', label: 'Actions', width: '160px' }
]

const availableColumns = [
  { key: 'image', label: 'Image', width: '80px' },
  { key: 'title', label: 'Banner' },
  { key: 'cta', label: 'CTA', width: '200px' },
  { key: 'display_order', label: 'Order', width: '70px' }
]

onMounted(() => {
  void bannerStore.fetchPlacements()
  void bannerStore.fetchBanners()
  void bannerStore.fetchAvailable()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-start justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Banners & Placements</h1>
        <p class="text-gray-500 mt-1">
          Storefront banner slots: images, copy, display windows and per-placement order
        </p>
      </div>
      <div class="flex gap-2">
        <button
          v-if="activeTab === 'banners' && can(ADMIN_PERMISSIONS.addBanner)"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
          @click="openBannerCreate"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Banner
        </button>
        <button
          v-if="activeTab === 'placements' && can(ADMIN_PERMISSIONS.addBannerPlacement)"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
          @click="openPlacementCreate"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New Placement
        </button>
      </div>
    </div>

    <div v-if="bannerStore.error || deleteError" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ deleteError || bannerStore.error }}
    </div>

    <div class="flex gap-2 border-b border-gray-200">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors"
        :class="activeTab === tab.key
          ? 'border-primary-600 text-primary-700'
          : 'border-transparent text-gray-500 hover:text-gray-800'"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Banners -->
    <template v-if="activeTab === 'banners'">
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div class="flex flex-wrap items-end gap-4">
          <div class="flex-1 min-w-[200px] max-w-md">
            <FormInput
              v-model="searchQuery"
              placeholder="Search banners (title / subtitle)..."
              @input="handleSearch"
            />
          </div>
          <div class="w-52">
            <FormSelect v-model="placementFilter" :options="placementOptions" @update:model-value="fetchBannerList(1)" />
          </div>
          <div class="w-44">
            <FormSelect v-model="activeFilter" :options="activeOptions" @update:model-value="fetchBannerList(1)" />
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
            {{ bannerStore.pagination.count }} banners
          </div>
        </div>
      </div>

      <DataTable :columns="bannerColumns" :data="bannerStore.banners" :loading="bannerStore.loading">
        <template #image="{ row }">
          <img
            v-if="row.image"
            :src="row.image"
            :alt="row.title"
            class="w-16 h-10 object-cover rounded border border-gray-200"
            loading="lazy"
          />
          <div v-else class="w-16 h-10 rounded bg-gray-100 border border-gray-200"></div>
        </template>
        <template #title="{ row }">
          <p class="font-medium text-gray-900">{{ row.title || '(untitled)' }}</p>
          <p class="text-xs text-gray-500 truncate max-w-[260px]">{{ row.subtitle }}</p>
        </template>
        <template #placement="{ row }">
          {{ bannerStore.placementName(row.placement) }}
        </template>
        <template #display_order="{ value }">
          {{ value }}
        </template>
        <template #is_active="{ row }">
          <span
            class="px-2 py-0.5 text-xs font-medium rounded-full"
            :class="row.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
          >
            {{ row.is_active ? 'Active' : 'Inactive' }}
          </span>
        </template>
        <template #window="{ row }">
          <span class="text-xs text-gray-600">{{ windowLabel(row) }}</span>
        </template>
        <template #actions="{ row }">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-if="can(ADMIN_PERMISSIONS.changeBanner)"
              class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
              @click="openBannerEdit(row, $event)"
            >
              Edit
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.changeBanner)"
              class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
              @click="openReorder(row.placement, $event)"
            >
              Reorder
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.deleteBanner)"
              class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
              @click="bannerToDelete = row"
            >
              Delete
            </button>
          </div>
        </template>
      </DataTable>

      <div v-if="bannerStore.pagination.count > bannerStore.pagination.pageSize" class="flex justify-center gap-2">
        <button
          :disabled="bannerStore.pagination.page <= 1"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="bannerStore.setPage(bannerStore.pagination.page - 1)"
        >
          Previous
        </button>
        <span class="px-3 py-1">
          Page {{ bannerStore.pagination.page }} of
          {{ Math.ceil(bannerStore.pagination.count / bannerStore.pagination.pageSize) }}
        </span>
        <button
          :disabled="bannerStore.pagination.page * bannerStore.pagination.pageSize >= bannerStore.pagination.count"
          class="px-3 py-1 border rounded disabled:opacity-50"
          @click="bannerStore.setPage(bannerStore.pagination.page + 1)"
        >
          Next
        </button>
      </div>
    </template>

    <!-- Placements -->
    <template v-else-if="activeTab === 'placements'">
      <DataTable
        :columns="placementColumns"
        :data="bannerStore.placements"
        :loading="bannerStore.placementsLoading"
      >
        <template #name="{ row }">
          <p class="font-medium text-gray-900">{{ row.name }}</p>
        </template>
        <template #code="{ row }">
          <span class="font-mono text-xs">{{ row.code }}</span>
        </template>
        <template #is_active="{ row }">
          <span
            class="px-2 py-0.5 text-xs font-medium rounded-full"
            :class="row.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'"
          >
            {{ row.is_active ? 'Active' : 'Inactive' }}
          </span>
        </template>
        <template #actions="{ row }">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-if="can(ADMIN_PERMISSIONS.changeBanner)"
              class="px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
              @click="openReorder(row.id, $event)"
            >
              Reorder
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.changeBannerPlacement)"
              class="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
              @click="openPlacementEdit(row, $event)"
            >
              Edit
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.deleteBannerPlacement)"
              class="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
              @click="placementToDelete = row"
            >
              Delete
            </button>
          </div>
        </template>
      </DataTable>
    </template>

    <!-- Available (campaign picker) -->
    <template v-else>
      <div class="p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
        Banners not yet linked to a campaign — this is the list the campaign banner picker offers.
      </div>
      <DataTable
        :columns="availableColumns"
        :data="bannerStore.available"
        :loading="bannerStore.availableLoading"
      >
        <template #image="{ row }">
          <img
            v-if="row.image"
            :src="row.image"
            :alt="row.title"
            class="w-16 h-10 object-cover rounded border border-gray-200"
            loading="lazy"
          />
          <div v-else class="w-16 h-10 rounded bg-gray-100 border border-gray-200"></div>
        </template>
        <template #title="{ row }">
          <p class="font-medium text-gray-900">{{ row.title || '(untitled)' }}</p>
          <p class="text-xs text-gray-500 truncate max-w-[260px]">{{ row.subtitle }}</p>
        </template>
        <template #cta="{ row }">
          <span class="text-xs text-gray-600">{{ row.cta_text || '—' }}</span>
        </template>
        <template #display_order="{ value }">
          {{ value }}
        </template>
      </DataTable>
    </template>

    <!-- Banner create/edit modal -->
    <FormModal
      :show="showBannerModal"
      :title="bannerModalTitle"
      size="xl"
      @close="showBannerModal = false"
      @submit="submitBanner"
    >
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="space-y-3">
          <div>
            <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Placement *</label>
            <select
              v-model="bannerForm.placement"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="" disabled>Select a placement</option>
              <option v-for="placement in bannerStore.placements" :key="placement.id" :value="String(placement.id)">
                {{ placement.name }} ({{ placement.code }})
              </option>
            </select>
          </div>
          <FormInput v-model="bannerForm.title" label="Title" placeholder="Summer collection" />
          <FormInput v-model="bannerForm.subtitle" label="Subtitle" placeholder="Light fabrics for the season" />
          <div class="grid grid-cols-2 gap-3">
            <FormInput v-model="bannerForm.cta_text" label="CTA text" placeholder="Shop now" />
            <FormInput v-model="bannerForm.cta_url" label="CTA URL" placeholder="/products?campaign=…" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <FormInput v-model="bannerForm.display_order" label="Display order" type="number" placeholder="1" />
            <label class="flex items-center gap-2 pt-6 text-sm text-gray-700">
              <input v-model="bannerForm.is_active" type="checkbox" class="rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
              Active
            </label>
          </div>
        </div>
        <div class="space-y-3">
          <div>
            <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Image {{ editingBanner ? '' : '*' }}</label>
            <input
              type="file"
              accept="image/*"
              class="block w-full text-sm text-gray-700"
              @change="onImageChange"
            />
            <img
              v-if="imagePreview"
              :src="imagePreview"
              alt="Banner image preview"
              class="mt-2 w-full h-28 object-cover rounded border border-gray-200"
            />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Mobile image</label>
            <input
              type="file"
              accept="image/*"
              class="block w-full text-sm text-gray-700"
              @change="onMobileImageChange"
            />
            <img
              v-if="mobileImagePreview"
              :src="mobileImagePreview"
              alt="Mobile image preview"
              class="mt-2 w-full h-28 object-cover rounded border border-gray-200"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Starts at</label>
              <input
                v-model="bannerForm.start_at"
                type="datetime-local"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-500 uppercase mb-1">Ends at</label>
              <input
                v-model="bannerForm.end_at"
                type="datetime-local"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>
          <p class="text-xs text-gray-500">
            Leave the window empty for always-on banners. Omitted fields on edit keep their stored value.
          </p>
        </div>
      </div>
      <p v-if="bannerFormError" class="mt-3 text-sm text-red-600">{{ bannerFormError }}</p>
      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showBannerModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
        >
          {{ submitting ? 'Saving…' : editingBanner ? 'Save Changes' : 'Create Banner' }}
        </button>
      </template>
    </FormModal>

    <!-- Placement create/edit modal -->
    <FormModal
      :show="showPlacementModal"
      :title="editingPlacement ? `Edit placement — ${editingPlacement.name}` : 'New placement'"
      @close="showPlacementModal = false"
      @submit="submitPlacement"
    >
      <div class="space-y-3">
        <FormInput v-model="placementForm.name" label="Name" placeholder="Home hero" />
        <FormInput v-model="placementForm.code" label="Code" placeholder="home-hero" />
        <FormInput v-model="placementForm.description" label="Description" placeholder="Top strip of the home page" />
        <label class="flex items-center gap-2 text-sm text-gray-700">
          <input v-model="placementForm.is_active" type="checkbox" class="rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
          Active
        </label>
      </div>
      <p v-if="placementFormError" class="mt-3 text-sm text-red-600">{{ placementFormError }}</p>
      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showPlacementModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="submitting"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
        >
          {{ submitting ? 'Saving…' : editingPlacement ? 'Save Changes' : 'Create Placement' }}
        </button>
      </template>
    </FormModal>

    <!-- Per-placement reorder modal -->
    <FormModal
      :show="showReorderModal"
      :title="reorderPlacementId !== null ? `Reorder banners — ${bannerStore.placementName(reorderPlacementId)}` : 'Reorder banners'"
      @close="showReorderModal = false"
      @submit="submitReorder"
    >
      <p class="text-sm text-gray-500 mb-3">
        The banners of one placement, top to bottom. Saving writes the new
        <code class="text-xs">display_order</code> for every row of this placement.
      </p>
      <ul class="divide-y divide-gray-100 border border-gray-200 rounded-lg">
        <li v-for="(row, index) in reorderRows" :key="row.id" class="flex items-center gap-3 p-2">
          <span class="w-6 text-xs text-gray-400 text-center">{{ index + 1 }}</span>
          <img
            v-if="row.image"
            :src="row.image"
            :alt="row.title"
            class="w-14 h-9 object-cover rounded border border-gray-200"
            loading="lazy"
          />
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-gray-900 truncate">{{ row.title || '(untitled)' }}</p>
            <p class="text-xs text-gray-500 truncate">{{ row.subtitle }}</p>
          </div>
          <div class="flex gap-1">
            <button
              type="button"
              class="px-2 py-1 text-xs border rounded disabled:opacity-40"
              :disabled="index === 0"
              @click="moveReorderRow(index, -1)"
            >
              ↑
            </button>
            <button
              type="button"
              class="px-2 py-1 text-xs border rounded disabled:opacity-40"
              :disabled="index === reorderRows.length - 1"
              @click="moveReorderRow(index, 1)"
            >
              ↓
            </button>
          </div>
        </li>
      </ul>
      <p v-if="reorderRows.length === 0" class="mt-3 text-sm text-gray-500">
        This placement has no banners yet.
      </p>
      <p v-if="reorderError" class="mt-3 text-sm text-red-600">{{ reorderError }}</p>
      <template #actions>
        <button
          type="button"
          class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          @click="showReorderModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          :disabled="reorderSaving || reorderRows.length === 0"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
        >
          {{ reorderSaving ? 'Saving…' : 'Save Order' }}
        </button>
      </template>
    </FormModal>

    <ConfirmModal
      :show="bannerToDelete !== null"
      title="Delete banner"
      :message="`Delete banner ‘${bannerToDelete?.title || '(untitled)'}’? It stops showing on the storefront.`"
      confirm-text="Delete"
      @confirm="runBannerDelete"
      @cancel="bannerToDelete = null"
    />

    <ConfirmModal
      :show="placementToDelete !== null"
      title="Delete placement"
      :message="`Delete placement ‘${placementToDelete?.name}’? Its banners keep their rows but lose this slot.`"
      confirm-text="Delete"
      @confirm="runPlacementDelete"
      @cancel="placementToDelete = null"
    />
  </div>
</template>
