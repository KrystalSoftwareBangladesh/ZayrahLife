<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { ProductImageSource } from '@/api/types'

const props = defineProps<{
  /**
   * Rendition sets of the product's images, in backend order — the default
   * image first (`default_image` semantics, guaranteed by the issue #169
   * mapping in `src/stores/products.ts`). `imageSources[i]` is always the
   * rendition set of `images[i]`.
   */
  sources: ProductImageSource[]
  productName: string
}>()

const activeIndex = ref(0)
const lightboxOpen = ref(false)

const fallbackSource: ProductImageSource = {
  url: '/logo.png',
  small: null,
  medium: null,
  width: null,
  height: null,
  alt: null
}

const activeSource = computed<ProductImageSource>(
  () => props.sources[activeIndex.value] ?? fallbackSource
)

// Rendition picks (issue #169 exposes image_small/image_medium where the
// payload carries them): the stage renders the medium rendition at 2x
// density, thumbnails the small one, the lightbox the full-size original.
const stageSrcset = computed<string | undefined>(() => {
  const source = activeSource.value
  const entries: string[] = []
  if (source.small) entries.push(`${source.small} 1x`)
  if (source.medium) entries.push(`${source.medium} 2x`)
  return entries.length >= 2 ? entries.join(', ') : undefined
})

const thumbUrl = (source: ProductImageSource): string =>
  source.small || source.medium || source.url

const selectImage = (index: number) => {
  activeIndex.value = index
}

const openLightbox = () => {
  if (props.sources.length > 0) lightboxOpen.value = true
}

const closeLightbox = () => {
  lightboxOpen.value = false
}

const stepImage = (delta: number) => {
  const count = props.sources.length
  if (count === 0) return
  activeIndex.value = (activeIndex.value + delta + count) % count
}

const onKeydown = (event: { key: string }) => {
  if (!lightboxOpen.value) return
  if (event.key === 'Escape') closeLightbox()
  else if (event.key === 'ArrowLeft') stepImage(-1)
  else if (event.key === 'ArrowRight') stepImage(1)
}

watch(lightboxOpen, (open) => {
  if (open) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

// Navigating to another product resets to its (default) first image.
watch(
  () => props.sources,
  () => {
    activeIndex.value = 0
    lightboxOpen.value = false
  }
)
</script>

<template>
  <div>
    <!-- Fixed-aspect stage: the cell size is CSS-owned (aspect-square), so
         neither rendition loading nor product switches shift the layout. -->
    <div class="relative aspect-square rounded-xl overflow-hidden bg-gray-100 mb-4">
      <img
        :src="activeSource.medium || activeSource.url"
        :srcset="stageSrcset"
        :alt="activeSource.alt || productName"
        :width="activeSource.width ?? undefined"
        :height="activeSource.height ?? undefined"
        decoding="async"
        class="block w-full h-full object-cover cursor-zoom-in"
        @click="openLightbox"
      />
      <button
        type="button"
        class="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-sm hover:bg-white transition-colors"
        aria-label="Open larger image"
        @click="openLightbox"
      >
        <svg class="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0zM10 7v6m-3-3h6" />
        </svg>
      </button>
    </div>

    <!-- Thumbnail strip (hidden for single-image products). -->
    <div v-if="sources.length > 1" class="flex gap-3 overflow-x-auto pb-1">
      <button
        v-for="(source, index) in sources"
        :key="source.url"
        type="button"
        :class="[
          'w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden border-2 transition-colors',
          activeIndex === index ? 'border-primary-600' : 'border-transparent hover:border-gray-300'
        ]"
        :aria-label="`View image ${index + 1} of ${sources.length}`"
        :aria-current="activeIndex === index"
        @click="selectImage(index)"
      >
        <img
          :src="thumbUrl(source)"
          :alt="source.alt || `${productName} ${index + 1}`"
          loading="lazy"
          decoding="async"
          class="w-full h-full object-cover"
        />
      </button>
    </div>

    <!-- Zoom lightbox: full-size original with keyboard navigation. -->
    <Teleport to="body">
      <div
        v-if="lightboxOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        role="dialog"
        aria-modal="true"
        :aria-label="`${productName} image viewer`"
        @click.self="closeLightbox"
      >
        <button
          type="button"
          class="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          aria-label="Close image viewer"
          @click="closeLightbox"
        >
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <img
          :src="activeSource.url"
          :alt="activeSource.alt || productName"
          class="max-h-[85vh] max-w-full object-contain"
          @click.stop
        />
        <template v-if="sources.length > 1">
          <button
            type="button"
            class="absolute left-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            aria-label="Previous image"
            @click="stepImage(-1)"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            class="absolute right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            aria-label="Next image"
            @click="stepImage(1)"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </template>
      </div>
    </Teleport>
  </div>
</template>
