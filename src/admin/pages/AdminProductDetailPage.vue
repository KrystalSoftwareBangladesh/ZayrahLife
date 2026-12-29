<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import StatusBadge from '@/components/admin/StatusBadge.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import ImageMaintenanceActions from '@/components/admin/ImageMaintenanceActions.vue'
import PriceHistoryModal from '@/components/admin/catalog/PriceHistoryModal.vue'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'
import { useInventoryStore } from '@/stores/admin/inventoryStore'
import { useAdminProductImageStore } from '@/stores/admin/productImageStore'
import type { ProductImageActionResult } from '@/stores/admin/productImageStore'
import type { ProductImage } from '@/api/types'

interface VariantRow {
  id: number
  sku: string
  color: string
  size: string
  stock: number
  lowStockThreshold: number
}

const route = useRoute()
const router = useRouter()
const inventoryStore = useInventoryStore()
const imageStore = useAdminProductImageStore()
// Permission seam (issue #123): product-image uploads, edits and deletes.
const { can } = useAdminPermissions()

const productId = computed(() => Number(route.params.id))
const product = computed(() => inventoryStore.getProductById(productId.value))

const showAdjustModal = ref(false)
const selectedVariant = ref<VariantRow | null>(null)
const adjustmentAmount = ref(0)

// issue #149: staff price-history viewer
const showPriceHistory = ref(false)

const getVariantStatus = (variant: VariantRow): string => {
  if (variant.stock === 0) return 'out_of_stock'
  if (variant.stock <= variant.lowStockThreshold) return 'low'
  return 'in_stock'
}

const openAdjustModal = (variant: VariantRow): void => {
  selectedVariant.value = variant
  adjustmentAmount.value = 0
  showAdjustModal.value = true
}

const confirmAdjustment = (): void => {
  if (product.value && selectedVariant.value && adjustmentAmount.value !== 0) {
    inventoryStore.adjustStock(
      product.value.productId,
      selectedVariant.value.id,
      adjustmentAmount.value
    )
  }
  showAdjustModal.value = false
  selectedVariant.value = null
}

// ── Product images ─────────────────────────────────────────────

const notice = ref('')
const dragActive = ref(false)
const deleteTarget = ref<ProductImage | null>(null)
const replaceTargetId = ref<number | null>(null)
const uploadInput = ref<HTMLInputElement | null>(null)
const replaceInput = ref<HTMLInputElement | null>(null)

const setFeedback = (result: ProductImageActionResult): void => {
  notice.value = result.success ? (result.message ?? '') : ''
}

const openUploadPicker = (): void => {
  uploadInput.value?.click()
}

const runUpload = async (files: File[]): Promise<void> => {
  if (files.length === 0) return
  notice.value = ''
  const result = await imageStore.uploadImages(productId.value, files)
  setFeedback(result)
}

const handleUploadChange = (event: Event): void => {
  const input = event.target as HTMLInputElement
  const files = input.files ? Array.from(input.files) : []
  input.value = ''
  void runUpload(files)
}

const handleDrop = (event: Event): void => {
  dragActive.value = false
  const files = (event as unknown as { dataTransfer?: { files?: ArrayLike<File> } }).dataTransfer?.files
  void runUpload(files ? Array.from(files) : [])
}

const openReplacePicker = (image: ProductImage): void => {
  replaceTargetId.value = image.id
  replaceInput.value?.click()
}

const handleReplaceChange = (event: Event): void => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const targetId = replaceTargetId.value
  replaceTargetId.value = null
  if (!file || targetId === null) return
  notice.value = ''
  void imageStore.replaceImage(targetId, file).then(setFeedback)
}

const moveImage = async (image: ProductImage, direction: -1 | 1): Promise<void> => {
  const index = imageStore.images.findIndex(item => item.id === image.id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= imageStore.images.length) return
  notice.value = ''
  const result = await imageStore.moveImage(image.id, target)
  setFeedback(result)
}

const setDefault = async (image: ProductImage): Promise<void> => {
  notice.value = ''
  const result = await imageStore.setDefault(image.id)
  setFeedback(result)
}

const optimizeImage = async (image: ProductImage): Promise<void> => {
  notice.value = ''
  const result = await imageStore.optimizeImage(image.id)
  setFeedback(result)
}

const confirmDelete = async (): Promise<void> => {
  const target = deleteTarget.value
  deleteTarget.value = null
  if (!target) return
  notice.value = ''
  const result = await imageStore.removeImage(target.id)
  setFeedback(result)
}

onMounted(() => {
  if (Number.isInteger(productId.value)) {
    void imageStore.fetchGallery(productId.value)
  }
})

watch(
  () => route.params.id,
  (id) => {
    const nextId = Number(id)
    if (Number.isInteger(nextId)) {
      notice.value = ''
      void imageStore.fetchGallery(nextId)
    }
  }
)
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center gap-4">
      <button @click="router.back()" class="p-2 hover:bg-gray-100 rounded-lg transition-colors">
        <svg class="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <div class="flex-1">
        <h1 class="text-2xl font-bold text-gray-900">Product Details</h1>
        <p class="text-gray-500">Manage product inventory</p>
      </div>
      <!-- issue #149: price history viewer -->
      <button
        @click="showPriceHistory = true"
        class="px-4 py-2 text-sm font-medium text-primary-700 bg-white border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors"
      >
        Price history
      </button>
    </div>

    <div v-if="!product" class="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
      <p class="text-gray-500">Product not found</p>
    </div>

    <template v-else>
      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div class="flex items-start justify-between">
          <div>
            <h2 class="text-xl font-bold text-gray-900">{{ product.productName }}</h2>
            <p class="text-gray-500 mt-1">{{ product.category }}</p>
          </div>
          <div class="text-right">
            <p class="text-2xl font-bold text-gray-900">৳{{ product.price.toFixed(2) }}</p>
            <p class="text-sm text-gray-500">Cost: ৳{{ product.cost.toFixed(2) }}</p>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 class="text-lg font-semibold text-gray-900 mb-4">Inventory Summary</h3>
        <div class="grid grid-cols-4 gap-6">
          <div>
            <p class="text-sm text-gray-500">Total Stock</p>
            <p class="text-2xl font-bold text-gray-900">{{ product.totalStock }}</p>
          </div>
          <div>
            <p class="text-sm text-gray-500">Variants</p>
            <p class="text-2xl font-bold text-gray-900">{{ product.variants.length }}</p>
          </div>
          <div>
            <p class="text-sm text-gray-500">Stock Value</p>
            <p class="text-2xl font-bold text-gray-900">৳{{ (product.totalStock * product.cost).toFixed(2) }}</p>
          </div>
          <div>
            <p class="text-sm text-gray-500">Potential Revenue</p>
            <p class="text-2xl font-bold text-green-600">৳{{ (product.totalStock * product.price).toFixed(2) }}</p>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div class="px-6 py-4 border-b border-gray-200">
          <h3 class="text-lg font-semibold text-gray-900">Variants</h3>
        </div>
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Color</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Size</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Stock</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            <tr v-for="variant in product.variants" :key="variant.id" class="hover:bg-gray-50">
              <td class="px-6 py-4 text-sm font-mono text-gray-900">{{ variant.sku }}</td>
              <td class="px-6 py-4 text-sm text-gray-900">{{ variant.color }}</td>
              <td class="px-6 py-4 text-sm text-gray-900">{{ variant.size }}</td>
              <td class="px-6 py-4 text-sm">
                <span :class="variant.stock === 0 ? 'text-red-600 font-bold' : variant.stock <= variant.lowStockThreshold ? 'text-yellow-600 font-medium' : 'text-gray-900'">
                  {{ variant.stock }}
                </span>
                <span class="text-gray-400 text-xs ml-1">(min: {{ variant.lowStockThreshold }})</span>
              </td>
              <td class="px-6 py-4">
                <StatusBadge :status="getVariantStatus(variant)" size="sm" />
              </td>
              <td class="px-6 py-4 text-right">
                <button
                  @click="openAdjustModal(variant)"
                  class="p-2 text-primary-600 hover:text-primary-700 rounded transition-colors"
                  aria-label="Adjust stock"
                  title="Adjust stock"
                >
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2m6 0c0 1.105-1.343 2-3 2m0-4V6m0 6v2m0 4v-2m0 0c1.657 0 3-.895 3-2m-6 0c0-1.105 1.343-2 3-2m0 0c1.657 0 3 .895 3 2m-9 8a9 9 0 1118 0 9 9 0 01-18 0z" />
                  </svg>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div class="px-6 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-lg font-semibold text-gray-900">Product Images</h3>
            <p class="text-sm text-gray-500">
              {{ imageStore.totalImages }} image{{ imageStore.totalImages === 1 ? '' : 's' }} ·
              jpg, jpeg, png or webp · up to 1 MB each
            </p>
          </div>
          <div class="flex items-center gap-2">
            <!-- Image maintenance (issue #120): bulk-optimize + resolution recalculation. -->
            <ImageMaintenanceActions />
            <!-- Image health (issue #176): summary, quality filters and the recalc run. -->
            <RouterLink
              :to="{ name: 'admin-image-health' }"
              class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Image health
            </RouterLink>
            <button
              v-if="can(ADMIN_PERMISSIONS.addProductImage)"
              @click="openUploadPicker"
              :disabled="imageStore.busy"
              class="px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Add images
            </button>
          </div>
        </div>

        <div class="p-6 space-y-4">
          <div v-if="imageStore.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
            {{ imageStore.error }}
          </div>
          <div v-else-if="notice" class="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
            {{ notice }}
          </div>

          <div
            class="border-2 border-dashed rounded-lg p-6 text-center transition-colors"
            :class="dragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300'"
            @dragenter.prevent="dragActive = true"
            @dragover.prevent="dragActive = true"
            @dragleave.prevent="dragActive = false"
            @drop.prevent="handleDrop"
          >
            <p class="text-sm text-gray-600">
              Drag and drop images here, or
              <button type="button" class="text-primary-600 hover:text-primary-700 font-medium" @click="openUploadPicker">
                browse
              </button>
            </p>
            <p class="text-xs text-gray-400 mt-1">The first image of a product becomes its default.</p>
          </div>

          <p v-if="imageStore.loading" class="text-sm text-gray-500">Loading images…</p>

          <div v-else-if="imageStore.images.length" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <div
              v-for="(image, index) in imageStore.images"
              :key="image.id"
              class="border rounded-lg overflow-hidden"
              :class="image.is_default ? 'border-gold-300' : 'border-gray-200'"
            >
              <div class="relative aspect-square bg-gray-100">
                <img
                  :src="image.image_small || image.image_medium || image.image"
                  :alt="image.alt_text || 'Product image'"
                  class="w-full h-full object-cover"
                />
                <span
                  v-if="image.is_default"
                  class="absolute top-2 left-2 px-2 py-0.5 rounded text-xs font-medium bg-gold-100 text-gold-800 border border-gold-300"
                >
                  Default
                </span>
                <span
                  class="absolute top-2 right-2 px-1.5 py-0.5 rounded text-xs font-medium bg-gray-900/60 text-white"
                  title="Gallery index (0-based; the value sent as the reorder target)"
                >
                  #{{ index }}
                </span>
              </div>
              <div class="p-2 space-y-1">
                <p class="text-xs text-gray-600 truncate" :title="image.alt_text || ''">
                  {{ image.alt_text || 'No alt text' }}
                </p>
                <p class="text-xs text-gray-400">{{ image.width }}×{{ image.height }}px</p>
                <div class="flex items-center justify-between gap-1 pt-1">
                  <div class="flex items-center gap-1">
                    <button
                      v-if="can(ADMIN_PERMISSIONS.changeProductImage)"
                      @click="moveImage(image, -1)"
                      :disabled="imageStore.busy || index === 0"
                      class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Move image earlier"
                      title="Move earlier"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <button
                      v-if="can(ADMIN_PERMISSIONS.changeProductImage)"
                      @click="moveImage(image, 1)"
                      :disabled="imageStore.busy || index === imageStore.images.length - 1"
                      class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Move image later"
                      title="Move later"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                  <div class="flex items-center gap-1">
                    <button
                      v-if="can(ADMIN_PERMISSIONS.changeProductImage)"
                      @click="setDefault(image)"
                      :disabled="imageStore.busy || image.is_default"
                      class="p-1.5 text-gold-600 hover:text-gold-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Set as default image"
                      title="Set as default"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                      </svg>
                    </button>
                    <button
                      v-if="can(ADMIN_PERMISSIONS.changeProductImage)"
                      @click="openReplacePicker(image)"
                      :disabled="imageStore.busy"
                      class="p-1.5 text-primary-600 hover:text-primary-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Replace image file"
                      title="Replace image"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </button>
                    <button
                      v-if="can(ADMIN_PERMISSIONS.addProductImage)"
                      @click="optimizeImage(image)"
                      :disabled="imageStore.busy"
                      class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Optimize image"
                      title="Optimize (max 500px)"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                      </svg>
                    </button>
                    <button
                      v-if="can(ADMIN_PERMISSIONS.deleteProductImage)"
                      @click="deleteTarget = image"
                      :disabled="imageStore.busy"
                      class="p-1.5 text-red-600 hover:text-red-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Delete image"
                      title="Delete image"
                    >
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p v-else class="text-sm text-gray-500">
            No images yet. Upload the first image — it becomes the product's default.
          </p>

          <input
            ref="uploadInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            class="hidden"
            @change="handleUploadChange"
          />
          <input
            ref="replaceInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="hidden"
            @change="handleReplaceChange"
          />
        </div>
      </div>
    </template>

    <ConfirmModal
      :show="showAdjustModal"
      title="Adjust Stock"
      :message="`Adjust stock for ${selectedVariant?.sku}. Enter positive number to add, negative to remove.`"
      confirmText="Apply"
      variant="primary"
      @confirm="confirmAdjustment"
      @cancel="showAdjustModal = false"
    >
      <template #default>
        <div class="my-4">
          <label class="block text-sm font-medium text-gray-700 mb-1">Adjustment Amount</label>
          <input
            v-model.number="adjustmentAmount"
            type="number"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            placeholder="e.g., 10 or -5"
          />
          <p class="text-sm text-gray-500 mt-1">
            Current: {{ selectedVariant?.stock }} → New: {{ (selectedVariant?.stock || 0) + adjustmentAmount }}
          </p>
        </div>
      </template>
    </ConfirmModal>

    <ConfirmModal
      :show="!!deleteTarget"
      title="Delete Image"
      :message="deleteTarget?.is_default ? 'Delete this image? It is the current default, so the next image will become the default.' : 'Delete this product image? This cannot be undone.'"
      confirmText="Delete"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
    />

    <!-- issue #149: price history (newest first, paginated) -->
    <PriceHistoryModal
      :show="showPriceHistory"
      :product-id="productId"
      @close="showPriceHistory = false"
    />
  </div>
</template>
