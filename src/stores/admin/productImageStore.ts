import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { productImagesApi } from '@/api/productImages'
import { formatApiError } from '@/utils/apiErrors'
import type {
  ProductImage,
  ProductImageBulkOptimization,
  ProductImageBulkUploadItem
} from '@/api/types'

/** Upload limits enforced by the backend (`validate_image`). */
export const PRODUCT_IMAGE_MAX_BYTES = 1024 * 1024
export const PRODUCT_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']
/** The bulk-upload endpoint accepts 1–10 images per request. */
export const PRODUCT_IMAGE_BULK_LIMIT = 10

export interface ProductImageActionResult {
  success: boolean
  error?: string
  message?: string
}

/**
 * Client-side pre-check mirroring the backend validation, so size/format
 * problems surface before a request is made.
 */
export function validateProductImageFile(file: File): string | null {
  const extension = file.name.includes('.') ? (file.name.split('.').pop() ?? '').toLowerCase() : ''
  if (!PRODUCT_IMAGE_EXTENSIONS.includes(extension)) {
    return `"${file.name}" is not a supported image format. Use jpg, jpeg, png, or webp.`
  }
  if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
    return `"${file.name}" is larger than 1 MB. Please upload a smaller image.`
  }
  return null
}

/** Server order for a gallery: `display_order`, then `created_at`, then `id`. */
function sortGallery(list: ProductImage[]): ProductImage[] {
  return [...list].sort(
    (a, b) =>
      a.display_order - b.display_order ||
      a.created_at.localeCompare(b.created_at) ||
      a.id - b.id
  )
}

export const useAdminProductImageStore = defineStore('adminProductImages', () => {
  const images = ref<ProductImage[]>([])
  const galleryProductId = ref<number | null>(null)
  const loading = ref(false)
  const busy = ref(false)
  const error = ref<string | null>(null)

  const totalImages = computed(() => images.value.length)
  const defaultImage = computed(() => images.value.find(image => image.is_default) ?? null)

  async function loadGallery(productId: number): Promise<void> {
    galleryProductId.value = productId
    images.value = sortGallery(await productImagesApi.listForProduct(productId))
  }

  /** Re-reads the gallery of the loaded product after a mutation. */
  async function refreshGallery(): Promise<void> {
    if (galleryProductId.value === null) return
    await loadGallery(galleryProductId.value)
  }

  async function fetchGallery(productId: number): Promise<void> {
    loading.value = true
    error.value = null
    try {
      await loadGallery(productId)
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load product images')
      images.value = []
    } finally {
      loading.value = false
    }
  }

  /** Uploads files for a product: one file uses the single endpoint, more use bulk-upload chunks. */
  async function uploadImages(productId: number, files: File[]): Promise<ProductImageActionResult> {
    error.value = null

    for (const file of files) {
      const problem = validateProductImageFile(file)
      if (problem) {
        error.value = problem
        return { success: false, error: problem }
      }
    }

    if (files.length === 0) {
      const message = 'Select at least one image to upload.'
      error.value = message
      return { success: false, error: message }
    }

    busy.value = true
    try {
      if (files.length === 1) {
        await productImagesApi.upload({ product: productId, image: files[0] })
      } else {
        for (let start = 0; start < files.length; start += PRODUCT_IMAGE_BULK_LIMIT) {
          const items: ProductImageBulkUploadItem[] = files.slice(start, start + PRODUCT_IMAGE_BULK_LIMIT).map(image => ({ image }))
          await productImagesApi.bulkUpload(productId, items)
        }
      }
      await loadGallery(productId)
      const message = `Uploaded ${files.length} image${files.length > 1 ? 's' : ''}.`
      return { success: true, message }
    } catch (err) {
      const message = formatApiError(err, 'Failed to upload images')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Sets the image as default; the backend unsets the previous default. */
  async function setDefault(id: number): Promise<ProductImageActionResult> {
    error.value = null
    busy.value = true
    try {
      await productImagesApi.setDefault(id)
      await refreshGallery()
      return { success: true, message: 'Default image updated.' }
    } catch (err) {
      const message = formatApiError(err, 'Failed to set the default image')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Moves the image to a zero-based position in the gallery. */
  async function moveImage(id: number, targetIndex: number): Promise<ProductImageActionResult> {
    error.value = null
    busy.value = true
    try {
      const reordered = await productImagesApi.reorder(id, targetIndex)
      images.value = sortGallery(reordered)
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to reorder images')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Replaces the file of one image, keeping its metadata and default flag. */
  async function replaceImage(id: number, file: File): Promise<ProductImageActionResult> {
    error.value = null

    const problem = validateProductImageFile(file)
    if (problem) {
      error.value = problem
      return { success: false, error: problem }
    }

    busy.value = true
    try {
      await productImagesApi.replaceImage(id, file)
      await refreshGallery()
      return { success: true, message: 'Image replaced.' }
    } catch (err) {
      const message = formatApiError(err, 'Failed to replace the image')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Soft-deletes the image; deleting the default promotes the next one. */
  async function removeImage(id: number): Promise<ProductImageActionResult> {
    error.value = null
    busy.value = true
    try {
      await productImagesApi.remove(id)
      await refreshGallery()
      return { success: true, message: 'Image deleted.' }
    } catch (err) {
      const message = formatApiError(err, 'Failed to delete the image')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Resizes one image to at most 500px; refreshes the gallery when URLs change. */
  async function optimizeImage(id: number): Promise<ProductImageActionResult> {
    error.value = null
    busy.value = true
    try {
      const result = await productImagesApi.optimize(id)
      await refreshGallery()
      return {
        success: true,
        message: result.optimized ? 'Image optimized.' : (result.message || 'Image is already optimized.')
      }
    } catch (err) {
      const message = formatApiError(err, 'Failed to optimize the image')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  /** Optimizes every gallery image in one bulk request (max 100 per request). */
  async function optimizeGallery(): Promise<ProductImageActionResult & { result?: ProductImageBulkOptimization }> {
    error.value = null
    const ids = images.value.map(image => image.id)
    if (ids.length === 0) {
      const message = 'There are no images to optimize.'
      error.value = message
      return { success: false, error: message }
    }

    busy.value = true
    try {
      const result = await productImagesApi.bulkOptimize(ids.slice(0, 100))
      await refreshGallery()
      const message = `Optimized ${result.optimized}, skipped ${result.skipped}, failed ${result.failed} of ${result.total}.`
      return { success: true, message, result }
    } catch (err) {
      const message = formatApiError(err, 'Failed to optimize images')
      error.value = message
      return { success: false, error: message }
    } finally {
      busy.value = false
    }
  }

  function clearError(): void {
    error.value = null
  }

  function reset(): void {
    images.value = []
    galleryProductId.value = null
    loading.value = false
    busy.value = false
    error.value = null
  }

  return {
    images,
    galleryProductId,
    loading,
    busy,
    error,
    totalImages,
    defaultImage,
    fetchGallery,
    uploadImages,
    setDefault,
    moveImage,
    replaceImage,
    removeImage,
    optimizeImage,
    optimizeGallery,
    clearError,
    reset
  }
})
