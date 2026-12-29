<script setup lang="ts">
import { ref, watch } from 'vue'
import DiscountFields, { type DiscountFormState } from '@/components/admin/catalog/DiscountFields.vue'
import { useAdminProductStore } from '@/stores/admin/productStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import type { ProductDetail } from '@/api/types'

const props = defineProps<{ product: ProductDetail | null }>()

const productStore = useAdminProductStore()
// Discount endpoints carry their own custom permission (centralised in
// ADMIN_PERMISSIONS since issue #170).
const { can } = useAdminPermissions()
const SET_PRODUCT_DISCOUNT = ADMIN_PERMISSIONS.setProductDiscount

const form = ref<DiscountFormState>({
  discount_type: 'PERCENTAGE',
  discount_value: '',
  starts_at: '',
  ends_at: ''
})

watch(
  () => props.product?.id,
  () => {
    form.value = { discount_type: 'PERCENTAGE', discount_value: '', starts_at: '', ends_at: '' }
  }
)

const formReady = (): boolean =>
  Boolean(form.value.discount_value.trim()) &&
  Boolean(form.value.starts_at) === Boolean(form.value.ends_at)

const toIso = (value: string): string | null => (value ? new Date(value).toISOString() : null)

const handleSet = async (): Promise<void> => {
  if (!props.product || !formReady()) return
  await productStore.setProductDiscount(props.product.id, {
    discount_type: form.value.discount_type,
    discount_value: form.value.discount_value.trim(),
    starts_at: toIso(form.value.starts_at),
    ends_at: toIso(form.value.ends_at)
  })
}

const handleRemove = async (): Promise<void> => {
  if (!props.product) return
  await productStore.removeProductDiscount(props.product.id)
}
</script>

<template>
  <div v-if="can(SET_PRODUCT_DISCOUNT)" class="border-t pt-4">
    <h4 class="font-medium text-gray-900 mb-1">Discount</h4>
    <p class="text-sm text-gray-500 mb-3">
      <template v-if="props.product?.is_on_sale">
        On sale<template v-if="props.product.discount_percent != null"> (−{{ props.product.discount_percent }}%)</template>
        <template v-if="props.product.discount_ends_at"> until {{ new Date(props.product.discount_ends_at).toLocaleString() }}</template>
      </template>
      <template v-else>No discount on this product.</template>
    </p>

    <DiscountFields v-model="form" />

    <div class="mt-4 flex items-center gap-2">
      <button
        type="button"
        :disabled="!formReady() || productStore.loading"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        @click="handleSet"
      >
        Set discount
      </button>
      <button
        v-if="props.product?.is_on_sale"
        type="button"
        :disabled="productStore.loading"
        class="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors"
        @click="handleRemove"
      >
        Remove discount
      </button>
    </div>
  </div>
</template>
