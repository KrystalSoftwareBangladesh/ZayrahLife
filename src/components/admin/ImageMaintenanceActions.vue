<script setup lang="ts">
import { computed } from 'vue'
import { useAdminProductImageStore } from '@/stores/admin/productImageStore'
import { useAdminImageMaintenanceStore } from '@/stores/admin/systemStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

/**
 * Image maintenance actions for the product-images admin UI (issue #120):
 * the bulk optimizer (`POST /product-images/bulk-optimize/?ids=`) and the
 * background resolution recalculation
 * (`POST /product-images/recalculate-resolution/`, 202 + polled run).
 * Self-contained: it reads the loaded gallery from the product-image store
 * and reports its own feedback.
 *
 * Permission seam (issue #123): the backend maps the recalculation actions
 * to `change_productimage`, while the synchronous `bulk-optimize` action is
 * a plain POST and is enforced as `add_productimage` by the method map —
 * the buttons mirror both exactly.
 */
const imageStore = useAdminProductImageStore()
const maintenance = useAdminImageMaintenanceStore()
const { can } = useAdminPermissions()

const imageIds = computed(() => imageStore.images.map(image => image.id))

const optimizeAll = async (): Promise<void> => {
  const result = await maintenance.bulkOptimize(imageIds.value)
  if (result.success && imageStore.galleryProductId !== null) {
    await imageStore.fetchGallery(imageStore.galleryProductId)
  }
}

const recalculateResolutions = async (): Promise<void> => {
  await maintenance.recalculateResolutions()
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <button
      v-if="can(ADMIN_PERMISSIONS.addProductImage)"
      :disabled="maintenance.busy || imageIds.length === 0"
      class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      title="Resize every gallery image to at most 500px (bulk-optimize)"
      @click="optimizeAll"
    >
      Optimize all
    </button>
    <button
      v-if="can(ADMIN_PERMISSIONS.changeProductImage)"
      :disabled="maintenance.busy"
      class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      title="Recompute width/height for every stored image in the background"
      @click="recalculateResolutions"
    >
      Recalculate resolutions
    </button>

    <div v-if="maintenance.error" class="basis-full p-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
      {{ maintenance.error }}
    </div>
    <div v-else-if="maintenance.notice" class="basis-full p-2 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
      {{ maintenance.notice }}
      <span v-if="maintenance.recalcStatus && !maintenance.recalcStatus.completed" class="text-gray-500">
        · progress {{ maintenance.recalcStatus.processed }}/{{ maintenance.recalcStatus.total }}
      </span>
    </div>
  </div>
</template>
