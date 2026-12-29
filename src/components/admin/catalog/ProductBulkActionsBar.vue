<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import BulkPreviewModal from '@/components/admin/catalog/BulkPreviewModal.vue'
import DiscountFields, { type DiscountFormState } from '@/components/admin/catalog/DiscountFields.vue'
import { useAdminProductStore, type ProductBulkAction } from '@/stores/admin/productStore'
import { brandsApi } from '@/api/products'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { ProductBrandRef } from '@/api/types'

const props = defineProps<{
  /** Selected product rows (1-100 per request; longer selections are batched). */
  selected: Array<{ id: number; name: string }>
}>()
const emit = defineEmits<{ refresh: []; clear: [] }>()

const productStore = useAdminProductStore()
// Permission seam (issue #123); the discount endpoints carry their own
// custom permission (centralised in ADMIN_PERMISSIONS since issue #170).
const { can } = useAdminPermissions()
const SET_PRODUCT_DISCOUNT = ADMIN_PERMISSIONS.setProductDiscount

type ConfigKind = 'brand' | 'warranty' | 'set-discount'

const openConfig = ref<ConfigKind | null>(null)
const pendingAction = ref<ProductBulkAction | null>(null)
const showPreview = ref(false)

const brandId = ref('')
const brands = ref<ProductBrandRef[]>([])
const warrantyText = ref('')
const discountForm = ref<DiscountFormState>({
  discount_type: 'PERCENTAGE',
  discount_value: '',
  starts_at: '',
  ends_at: ''
})

const ids = computed(() => props.selected.map(row => row.id))

const brandOptions = computed(() =>
  brands.value.map(brand => ({ value: String(brand.id), label: brand.name || `#${brand.id}` }))
)

const targetLabel = computed(() => {
  const count = props.selected.length
  switch (pendingAction.value?.kind) {
    case 'brand': {
      const brand = brands.value.find(item => String(item.id) === brandId.value)
      return brandId.value && brand
        ? `Set brand to '${brand.name}' on ${count} product${count === 1 ? '' : 's'}`
        : `Clear the brand on ${count} product${count === 1 ? '' : 's'}`
    }
    case 'warranty':
      return pendingAction.value.warranty
        ? `Set warranty to '${pendingAction.value.warranty}' on ${count} product${count === 1 ? '' : 's'}`
        : `Clear the warranty on ${count} product${count === 1 ? '' : 's'}`
    case 'set-discount':
      return `Set a ${pendingAction.value.discount.discount_type === 'FLAT' ? 'flat' : 'percentage'} discount on ${count} product${count === 1 ? '' : 's'}`
    case 'remove-discount':
      return `Remove the discount on ${count} product${count === 1 ? '' : 's'}`
    default:
      return ''
  }
})

watch(openConfig, async kind => {
  if (kind !== 'brand') return
  if (brands.value.length === 0) {
    const page = await brandsApi.list({ page_size: 200 })
    brands.value = page.results
  }
})

const openActionModal = (kind: ConfigKind): void => {
  productStore.clearError()
  openConfig.value = kind
}

const toIso = (value: string): string | null =>
  value ? new Date(value).toISOString() : null

const buildAction = (kind: ConfigKind): ProductBulkAction | null => {
  switch (kind) {
    case 'brand':
      return { kind: 'brand', brand: brandId.value ? Number(brandId.value) : null }
    case 'warranty':
      return { kind: 'warranty', warranty: warrantyText.value.trim() }
    case 'set-discount': {
      const form = discountForm.value
      if (!form.discount_value.trim()) return null
      if (Boolean(form.starts_at) !== Boolean(form.ends_at)) return null
      return {
        kind: 'set-discount',
        discount: {
          discount_type: form.discount_type,
          discount_value: form.discount_value.trim(),
          starts_at: toIso(form.starts_at),
          ends_at: toIso(form.ends_at)
        }
      }
    }
    default:
      return null
  }
}

/** Config modal submit: close the config, run the dry-run preview. */
const previewFromConfig = async (): Promise<void> => {
  const kind = openConfig.value
  if (!kind) return
  const action = buildAction(kind)
  if (!action) return

  openConfig.value = null
  pendingAction.value = action
  const preview = await productStore.runBulkAction(ids.value, action, true)
  if (preview) showPreview.value = true
}

/** No configuration needed: straight to the dry-run preview. */
const previewRemoveDiscount = async (): Promise<void> => {
  pendingAction.value = { kind: 'remove-discount' }
  const preview = await productStore.runBulkAction(ids.value, { kind: 'remove-discount' }, true)
  if (preview) showPreview.value = true
}

const applyPending = async (): Promise<void> => {
  const action = pendingAction.value
  if (!action) return
  const applied = await productStore.runBulkAction(ids.value, action, false)
  if (applied) {
    // Keep the selection until the result is closed so the applied report
    // stays readable; the list refresh shows what actually changed.
    emit('refresh')
  }
}

const closePreview = (): void => {
  showPreview.value = false
  productStore.clearBulkPreview()
  pendingAction.value = null
  emit('clear')
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <span class="text-sm font-medium text-gray-700">{{ props.selected.length }} selected</span>

    <button
      v-if="can(ADMIN_PERMISSIONS.changeProduct)"
      class="px-3 py-1.5 text-sm font-medium text-primary-700 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100 transition-colors"
      @click="openActionModal('brand')"
    >
      Set brand
    </button>
    <button
      v-if="can(ADMIN_PERMISSIONS.changeProduct)"
      class="px-3 py-1.5 text-sm font-medium text-primary-700 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100 transition-colors"
      @click="openActionModal('warranty')"
    >
      Set warranty
    </button>
    <button
      v-if="can(SET_PRODUCT_DISCOUNT)"
      class="px-3 py-1.5 text-sm font-medium text-gold-700 bg-gold-50 border border-gold-200 rounded-lg hover:bg-gold-100 transition-colors"
      @click="openActionModal('set-discount')"
    >
      Set discount
    </button>
    <button
      v-if="can(SET_PRODUCT_DISCOUNT)"
      class="px-3 py-1.5 text-sm font-medium text-gold-700 bg-gold-50 border border-gold-200 rounded-lg hover:bg-gold-100 transition-colors"
      @click="previewRemoveDiscount"
    >
      Remove discount
    </button>
    <button
      class="px-3 py-1.5 text-sm font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
      @click="emit('clear')"
    >
      Clear
    </button>

    <!-- Config modal: brand -->
    <FormModal
      :show="openConfig === 'brand'"
      title="Bulk: Set Brand"
      @close="openConfig = null"
      @submit="previewFromConfig"
    >
      <div class="space-y-4">
        <p class="text-sm text-gray-500">
          {{ props.selected.length }} product{{ props.selected.length === 1 ? '' : 's' }} selected.
          Pick a brand to set, or leave empty to clear the brand. The next step previews the change.
        </p>
        <FormSelect v-model="brandId" label="Brand" :options="brandOptions" placeholder="No brand (clear)" />
      </div>
      <template #actions>
        <button
          type="submit"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
        >
          Preview
        </button>
      </template>
    </FormModal>

    <!-- Config modal: warranty -->
    <FormModal
      :show="openConfig === 'warranty'"
      title="Bulk: Set Warranty"
      @close="openConfig = null"
      @submit="previewFromConfig"
    >
      <div class="space-y-4">
        <p class="text-sm text-gray-500">
          Short warranty text such as "1 Year" (max 100 characters). Leave empty to clear it.
          The next step previews the change.
        </p>
        <FormInput v-model="warrantyText" label="Warranty" placeholder="e.g. 1 Year" />
      </div>
      <template #actions>
        <button
          type="submit"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
        >
          Preview
        </button>
      </template>
    </FormModal>

    <!-- Config modal: discount -->
    <FormModal
      :show="openConfig === 'set-discount'"
      title="Bulk: Set Discount"
      @close="openConfig = null"
      @submit="previewFromConfig"
    >
      <div class="space-y-4">
        <p class="text-sm text-gray-500">
          The same discount on {{ props.selected.length }} product{{ props.selected.length === 1 ? '' : 's' }}.
          Products that cannot take it block the whole request — the preview lists them.
        </p>
        <DiscountFields v-model="discountForm" compact />
        <p v-if="!discountForm.discount_value.trim() || Boolean(discountForm.starts_at) !== Boolean(discountForm.ends_at)" class="text-sm text-red-600">
          Fill the value and give both dates (or neither).
        </p>
      </div>
      <template #actions>
        <button
          type="submit"
          :disabled="!discountForm.discount_value.trim() || Boolean(discountForm.starts_at) !== Boolean(discountForm.ends_at)"
          class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Preview
        </button>
      </template>
    </FormModal>

    <!-- Preview (dry run) → apply -->
    <BulkPreviewModal
      :show="showPreview"
      :title="targetLabel"
      :report="productStore.bulkPreview"
      :busy="productStore.bulkBusy"
      @close="closePreview"
      @apply="applyPending"
    />
  </div>
</template>
