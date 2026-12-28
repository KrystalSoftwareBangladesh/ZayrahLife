<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import CampaignBannerPicker from '@/components/campaign/CampaignBannerPicker.vue'
import { useAdminCampaignStore, type SelectOption } from '@/stores/admin/campaignStore'
import { useCategoryStore } from '@/stores/admin/categoryStore'
import { cmsApi } from '@/api/cms'
import type {
  CampaignConflict,
  CampaignCreateRequest,
  CampaignDetail,
  CampaignDiscountType,
  CampaignSelectionKind,
  CampaignSelectionRequest,
  CampaignUpdateRequest,
  CmsPageSummary
} from '@/api/types'

const props = withDefaults(defineProps<{
  show: boolean
  /** null opens the create form; otherwise the edit form for this campaign. */
  campaign?: CampaignDetail | null
  submitting?: boolean
  error?: string | null
  conflicts?: CampaignConflict[]
}>(), {
  campaign: null,
  submitting: false,
  error: null,
  conflicts: () => []
})

const emit = defineEmits<{
  close: []
  submit: [payload: CampaignCreateRequest | CampaignUpdateRequest]
}>()

const campaignStore = useAdminCampaignStore()
const categoryStore = useCategoryStore()

interface SelectionRow {
  kind: CampaignSelectionKind
  target: string
  includeDescendants: boolean
  overrideType: '' | CampaignDiscountType
  overrideValue: string
}

const KIND_OPTIONS: Array<{ value: CampaignSelectionKind; label: string }> = [
  { value: 'PRODUCT', label: 'Product' },
  { value: 'CATEGORY', label: 'Category' },
  { value: 'BRAND', label: 'Brand' },
  { value: 'EXCLUDE_PRODUCT', label: 'Excluded product' }
]

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'FLAT', label: 'Flat amount (৳)' },
  { value: 'PERCENTAGE', label: 'Percentage (%)' }
]

const form = ref({
  name: '',
  slug: '',
  description: '',
  note: '',
  discountType: 'PERCENTAGE' as CampaignDiscountType,
  discountValue: '',
  startAt: '',
  endAt: ''
})
const rows = ref<SelectionRow[]>([])
const formError = ref('')

/** Storefront links: banners (multi) and one CMS page. */
const selectedBannerIds = ref<number[]>([])
const cmsPages = ref<CmsPageSummary[]>([])
const selectedCmsPage = ref('')
/** Remounts the banner picker per open so its `available/` list stays fresh. */
const linkPickerKey = ref(0)

const productSearch = ref('')
let productSearchTimeout: number | null = null

const isLiveEdit = computed(() => props.campaign?.phase === 'LIVE')
const isCreate = computed(() => props.campaign === null)
const title = computed(() => (props.campaign ? `Edit ${props.campaign.name}` : 'Create Campaign'))

// A live campaign can still change its name, text, banner/page links and end
// date; the rule, selection and start must not move under customers (the
// backend enforces the same whitelist, which keeps banners and cms_page).
const canEditRule = computed(() => !isLiveEdit.value)
const canEditSelections = computed(() => !isLiveEdit.value)

function toLocalInput(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIso(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function resetForm(): void {
  formError.value = ''
  const campaign = props.campaign
  form.value = {
    name: campaign?.name ?? '',
    slug: campaign?.slug ?? '',
    description: campaign?.description ?? '',
    note: campaign?.note ?? '',
    discountType: campaign?.discount_type ?? 'PERCENTAGE',
    discountValue: campaign ? String(Number(campaign.discount_value)) : '',
    startAt: toLocalInput(campaign?.start_at),
    endAt: toLocalInput(campaign?.end_at)
  }
  rows.value = (campaign?.selections ?? []).map(selection => ({
    kind: selection.kind,
    target: String(selection.product ?? selection.category ?? selection.brand ?? ''),
    includeDescendants: selection.include_descendants,
    overrideType: selection.override_type || '',
    overrideValue: selection.override_value ? String(Number(selection.override_value)) : ''
  }))
  selectedBannerIds.value = (campaign?.banners ?? []).map(banner => banner.id)
  selectedCmsPage.value = campaign?.cms_page ? String(campaign.cms_page.id) : ''
}

async function loadCmsPages(): Promise<void> {
  try {
    cmsPages.value = await cmsApi.listPages()
  } catch {
    cmsPages.value = []
  }
}

const cmsPageChoices = computed(() => [
  { value: '', label: 'None' },
  ...cmsPages.value.map(page => ({
    value: String(page.id),
    label: page.path ? `${page.title} (${page.path})` : page.title
  }))
])

function selectionTargets(kind: CampaignSelectionKind): SelectOption[] {
  const campaign = props.campaign
  if (!campaign) return []
  return campaign.selections
    .filter(selection => selection.kind === kind)
    .map(selection => {
      const id = selection.product ?? selection.category ?? selection.brand
      const name = selection.product_name ?? selection.category_name ?? selection.brand_name
      return { value: String(id ?? ''), label: name || `#${id}` }
    })
    .filter(option => option.value !== '')
}

function mergeOptions(base: SelectOption[], extra: SelectOption[]): SelectOption[] {
  const merged = [...base]
  extra.forEach(option => {
    if (!merged.some(item => item.value === option.value)) merged.push(option)
  })
  return merged
}

const categoryChoices = computed(() =>
  mergeOptions(
    categoryStore.categoryOptions.map(category => ({ value: String(category.id), label: category.name })),
    selectionTargets('CATEGORY')
  )
)
const productChoices = computed(() =>
  mergeOptions(
    campaignStore.productOptions,
    [...selectionTargets('PRODUCT'), ...selectionTargets('EXCLUDE_PRODUCT')]
  )
)
const brandChoices = computed(() =>
  mergeOptions(campaignStore.brandOptions, selectionTargets('BRAND'))
)

function targetOptions(kind: CampaignSelectionKind): SelectOption[] {
  if (kind === 'CATEGORY') return categoryChoices.value
  if (kind === 'BRAND') return brandChoices.value
  return productChoices.value
}

function addRow(): void {
  rows.value.push({
    kind: 'PRODUCT',
    target: '',
    includeDescendants: true,
    overrideType: '',
    overrideValue: ''
  })
}

function removeRow(index: number): void {
  rows.value.splice(index, 1)
}

function handleRowKindChange(row: SelectionRow): void {
  row.target = ''
  row.overrideType = ''
  row.overrideValue = ''
}

function handleProductSearch(): void {
  if (productSearchTimeout) clearTimeout(productSearchTimeout)
  productSearchTimeout = window.setTimeout(() => {
    void campaignStore.loadProductOptions(productSearch.value)
  }, 400)
}

function toSelectionRequest(row: SelectionRow): CampaignSelectionRequest {
  const target = Number(row.target)
  const request: CampaignSelectionRequest = {
    kind: row.kind,
    include_descendants: row.includeDescendants
  }
  if (row.kind === 'CATEGORY') request.category = target
  else if (row.kind === 'BRAND') request.brand = target
  else request.product = target

  if (row.kind === 'PRODUCT' && row.overrideType && row.overrideValue.trim() !== '') {
    request.override_type = row.overrideType
    request.override_value = row.overrideValue.trim()
  }
  return request
}

function selectionSignature(requests: CampaignSelectionRequest[]): string {
  const normalized = requests.map(request => ({
    kind: request.kind,
    product: request.product ?? null,
    category: request.category ?? null,
    brand: request.brand ?? null,
    include_descendants: request.include_descendants !== false,
    override_type: request.override_type ?? '',
    override_value: request.override_value === undefined ? null : String(request.override_value)
  }))
  normalized.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  return JSON.stringify(normalized)
}

function validate(): string | null {
  if (!form.value.name.trim()) return 'A campaign needs a name.'

  if (canEditRule.value) {
    const value = Number(form.value.discountValue)
    if (!Number.isFinite(value) || value <= 0) return 'The discount value must be greater than zero.'
    if (form.value.discountType === 'PERCENTAGE' && value > 100) return 'A percentage cannot be over 100.'

    for (const row of rows.value) {
      if (!row.target) return 'Every selection needs a product, category or brand.'
      const hasType = Boolean(row.overrideType)
      const hasValue = row.overrideValue.trim() !== ''
      if (hasType !== hasValue) return 'An override needs both a type and a value.'
    }
  }

  const startAt = toIso(form.value.startAt)
  const endAt = toIso(form.value.endAt)
  if (startAt && endAt && endAt <= startAt) return 'The end must be after the start.'
  if (props.campaign && props.campaign.state !== 'DRAFT' && !endAt) {
    return 'A published campaign needs an end date.'
  }

  return null
}

function handleSubmit(): void {
  formError.value = ''
  const validationError = validate()
  if (validationError) {
    formError.value = validationError
    return
  }

  const name = form.value.name.trim()
  const description = form.value.description.trim()
  const note = form.value.note.trim()
  const startAt = toIso(form.value.startAt)
  const endAt = toIso(form.value.endAt)

  if (isCreate.value) {
    const payload: CampaignCreateRequest = {
      name,
      description,
      note,
      discount_type: form.value.discountType,
      discount_value: form.value.discountValue.trim(),
      start_at: startAt,
      end_at: endAt,
      banners: selectedBannerIds.value,
      cms_page: selectedCmsPage.value ? Number(selectedCmsPage.value) : null,
      selections: rows.value.map(toSelectionRequest)
    }
    const slug = form.value.slug.trim()
    if (slug) payload.slug = slug
    emit('submit', payload)
    return
  }

  const campaign = props.campaign as CampaignDetail
  const payload: CampaignUpdateRequest = {}
  if (name !== campaign.name) payload.name = name
  if (description !== campaign.description) payload.description = description
  if (note !== campaign.note) payload.note = note
  if ((endAt ?? null) !== (campaign.end_at ? new Date(campaign.end_at).toISOString() : null)) {
    payload.end_at = endAt
  }

  if (canEditRule.value) {
    const slug = form.value.slug.trim()
    if (slug !== campaign.slug) payload.slug = slug
    if (form.value.discountType !== campaign.discount_type) payload.discount_type = form.value.discountType
    if (Number(form.value.discountValue) !== Number(campaign.discount_value)) {
      payload.discount_value = form.value.discountValue.trim()
    }
    if ((startAt ?? null) !== (campaign.start_at ? new Date(campaign.start_at).toISOString() : null)) {
      payload.start_at = startAt
    }
    const selections = rows.value.map(toSelectionRequest)
    if (selectionSignature(selections) !== selectionSignature(campaign.selections.map(selection => ({
      kind: selection.kind,
      product: selection.product,
      category: selection.category,
      brand: selection.brand,
      include_descendants: selection.include_descendants,
      override_type: selection.override_type,
      override_value: selection.override_value
    })))) {
      payload.selections = selections
    }
  }

  // Banner/page links stay editable on a live campaign (the backend whitelist
  // keeps `banners` and `cms_page`), so they diff outside the rule block.
  const bannerIds = [...selectedBannerIds.value].sort((a, b) => a - b)
  const linkedBannerIds = campaign.banners.map(banner => banner.id).sort((a, b) => a - b)
  if (bannerIds.join() !== linkedBannerIds.join()) payload.banners = selectedBannerIds.value

  const cmsPageId = selectedCmsPage.value ? Number(selectedCmsPage.value) : null
  if (cmsPageId !== (campaign.cms_page?.id ?? null)) payload.cms_page = cmsPageId

  if (Object.keys(payload).length === 0) {
    emit('close')
    return
  }

  emit('submit', payload)
}

watch(() => props.show, visible => {
  if (visible) {
    linkPickerKey.value += 1
    void loadCmsPages()
    resetForm()
  }
})

onMounted(() => {
  resetForm()
  void loadCmsPages()
  void categoryStore.fetchCategoryOptions()
  void campaignStore.loadProductOptions()
  void campaignStore.loadBrandOptions()
})
</script>

<template>
  <FormModal
    :show="show"
    :title="title"
    size="xl"
    @close="emit('close')"
    @submit="handleSubmit"
  >
    <div class="space-y-6">
      <div
        v-if="isLiveEdit"
        class="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800"
      >
        A live campaign can only change its name, text, banner/page links and end
        date — prices must not move under customers. Clone it to change what it covers.
      </div>

      <div
        v-if="error"
        class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600"
      >
        {{ error }}
      </div>

      <div
        v-if="conflicts.length > 0"
        class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600"
      >
        <p class="font-medium mb-1">These products clash with another campaign:</p>
        <ul class="list-disc list-inside space-y-0.5">
          <li v-for="conflict in conflicts" :key="conflict.product_id">
            {{ conflict.product_name }} — already in "{{ conflict.campaign_name }}"
          </li>
        </ul>
      </div>

      <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormInput
          v-model="form.name"
          label="Name"
          placeholder="Eid Sale"
        />
        <FormInput
          v-model="form.slug"
          label="Slug"
          placeholder="Leave empty to generate from the name"
          :disabled="!canEditRule"
        />
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormSelect
          v-model="form.discountType"
          label="Discount type"
          :options="DISCOUNT_TYPE_OPTIONS"
          :disabled="!canEditRule"
        />
        <FormInput
          v-model="form.discountValue"
          label="Discount value"
          type="number"
          step="0.01"
          min="0"
          :disabled="!canEditRule"
        />
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormInput
          v-model="form.startAt"
          label="Starts at"
          type="datetime-local"
          :disabled="!canEditRule"
        />
        <FormInput
          v-model="form.endAt"
          label="Ends at"
          type="datetime-local"
        />
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          v-model="form.description"
          rows="3"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          placeholder="Shown on the campaign landing page..."
        ></textarea>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Internal note</label>
        <textarea
          v-model="form.note"
          rows="2"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          placeholder="Only visible to staff..."
        ></textarea>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Linked CMS page</label>
        <select
          v-model="selectedCmsPage"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option
            v-for="choice in cmsPageChoices"
            :key="choice.value"
            :value="choice.value"
          >
            {{ choice.label }}
          </option>
        </select>
        <p class="text-xs text-gray-500 mt-1">
          Optional content page that presents the campaign on the storefront.
        </p>
      </div>

      <CampaignBannerPicker
        :key="linkPickerKey"
        v-model="selectedBannerIds"
        :campaign-banners="campaign?.banners ?? []"
      />

      <div>
        <div class="flex items-center justify-between mb-2">
          <label class="block text-sm font-medium text-gray-700">Product selection</label>
          <button
            v-if="canEditSelections"
            type="button"
            class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
            @click="addRow"
          >
            Add Selection
          </button>
        </div>
        <p class="text-xs text-gray-500 mb-3">
          What the campaign covers. Products already in another campaign are
          kept out and reported after saving.
        </p>

        <div
          v-if="canEditSelections && rows.some(row => row.kind === 'PRODUCT' || row.kind === 'EXCLUDE_PRODUCT')"
          class="mb-3 max-w-md"
        >
          <FormInput
            v-model="productSearch"
            placeholder="Search products for the picker..."
            @input="handleProductSearch"
          />
        </div>

        <div v-if="rows.length > 0" class="space-y-3">
          <div
            v-for="(row, index) in rows"
            :key="index"
            class="p-3 border border-gray-200 rounded-lg grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            <FormSelect
              v-model="row.kind"
              label="Kind"
              :options="KIND_OPTIONS"
              :disabled="!canEditSelections"
              @update:model-value="handleRowKindChange(row)"
            />
            <FormSelect
              v-model="row.target"
              :label="row.kind === 'CATEGORY' ? 'Category' : row.kind === 'BRAND' ? 'Brand' : 'Product'"
              :options="targetOptions(row.kind)"
              :placeholder="`Select a ${row.kind === 'CATEGORY' ? 'category' : row.kind === 'BRAND' ? 'brand' : 'product'}`"
              :disabled="!canEditSelections"
            />

            <label
              v-if="row.kind === 'CATEGORY'"
              class="flex items-center gap-2 text-sm text-gray-700"
            >
              <input
                v-model="row.includeDescendants"
                type="checkbox"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                :disabled="!canEditSelections"
              />
              Include subcategories
            </label>

            <div
              v-if="row.kind === 'PRODUCT'"
              class="flex items-end gap-2"
            >
              <div class="flex-1">
                <label class="block text-sm font-medium text-gray-700 mb-1">Override</label>
                <select
                  v-model="row.overrideType"
                  :disabled="!canEditSelections"
                  class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Campaign rule</option>
                  <option value="FLAT">Flat amount (৳)</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                </select>
              </div>
              <div class="w-32">
                <FormInput
                  v-model="row.overrideValue"
                  label="Value"
                  type="number"
                  step="0.01"
                  min="0"
                  :disabled="!canEditSelections || !row.overrideType"
                />
              </div>
            </div>

            <div class="flex items-end justify-end md:col-span-2">
              <button
                v-if="canEditSelections"
                type="button"
                class="px-3 py-1 text-xs font-medium text-red-600 bg-red-50 rounded hover:bg-red-100"
                @click="removeRow(index)"
              >
                Remove
              </button>
            </div>
          </div>
        </div>

        <p v-else class="text-sm text-gray-500">
          No products selected yet — the campaign would cover nothing until a selection is added.
        </p>
      </div>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        :disabled="submitting"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
      >
        {{ submitting ? 'Saving…' : isCreate ? 'Create Campaign' : 'Save Changes' }}
      </button>
    </template>
  </FormModal>
</template>
