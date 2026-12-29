<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FormModal from '@/components/admin/FormModal.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import { useCategoryStore } from '@/stores/admin/categoryStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const props = defineProps<{ show: boolean }>()
const emit = defineEmits<{ close: [] }>()

const categoryStore = useCategoryStore()
// Permission seam (issue #123): category edits gate the featured mutations.
const { can } = useAdminPermissions()

const pickedId = ref('')
const iconInput = ref<HTMLInputElement | null>(null)

const featuredIds = computed(() => new Set(categoryStore.featured.map(item => item.id)))

const pickedCategory = computed(() =>
  categoryStore.categoryOptions.find(category => category.id === Number(pickedId.value)) || null
)

/** Featured state from the live featured list, not the possibly stale option row. */
const pickedFeatured = computed(() => featuredIds.value.has(Number(pickedId.value)))

const pickerOptions = computed(() =>
  categoryStore.categoryOptions.map(category => ({
    value: String(category.id),
    label: `${category.name}${featuredIds.value.has(category.id) ? ' (featured)' : ''}`
  }))
)

watch(
  () => props.show,
  visible => {
    if (!visible) return
    categoryStore.clearError()
    void categoryStore.fetchFeatured()
  }
)

const moveFeatured = async (index: number, direction: -1 | 1): Promise<void> => {
  const target = index + direction
  const list = categoryStore.featured
  if (target < 0 || target >= list.length) return
  const next = [...list]
  const [row] = next.splice(index, 1)
  next.splice(target, 0, row)
  await categoryStore.reorderFeaturedCategories(next.map(item => item.id))
}

const toggleFeatured = async (id: number, featured: boolean): Promise<void> => {
  await categoryStore.setFeatured(id, featured)
}

const openIconPicker = (): void => {
  iconInput.value?.click()
}

const handleIconChange = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !pickedId.value) return
  await categoryStore.uploadFeaturedIcon(Number(pickedId.value), file)
}
</script>

<template>
  <FormModal
    :show="props.show"
    title="Featured Categories"
    size="lg"
    @close="emit('close')"
    @submit="emit('close')"
  >
    <div class="space-y-6">
      <div v-if="categoryStore.error" class="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
        {{ categoryStore.error }}
      </div>

      <section>
        <h4 class="text-sm font-medium text-gray-900 mb-1">Featured order</h4>
        <p class="text-xs text-gray-500 mb-2">
          Top to bottom on the storefront. Every featured category is saved in one reorder pass.
        </p>
        <p v-if="categoryStore.featuredLoading" class="text-sm text-gray-500">Loading…</p>
        <p v-else-if="categoryStore.featured.length === 0" class="text-sm text-gray-500">
          No featured categories yet. Feature one below — it needs a featured icon first.
        </p>
        <ul v-else class="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
          <li
            v-for="(item, index) in categoryStore.featured"
            :key="item.id"
            class="flex items-center gap-3 px-3 py-2 bg-white"
          >
            <img
              v-if="item.featured_icon"
              :src="item.featured_icon"
              :alt="`${item.name} icon`"
              width="32"
              height="32"
              loading="lazy"
              decoding="async"
              class="w-8 h-8 rounded object-cover bg-gray-100"
            />
            <span v-else class="w-8 h-8 rounded bg-gray-100"></span>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium text-gray-900 truncate">{{ item.name }}</p>
              <p class="text-xs text-gray-400 truncate">{{ item.slug }}</p>
            </div>
            <button
              type="button"
              :disabled="index === 0 || categoryStore.featuredBusy"
              class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Move up"
              title="Move up"
              @click="moveFeatured(index, -1)"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
              </svg>
            </button>
            <button
              type="button"
              :disabled="index === categoryStore.featured.length - 1 || categoryStore.featuredBusy"
              class="p-1.5 text-gray-500 hover:text-gray-700 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Move down"
              title="Move down"
              @click="moveFeatured(index, 1)"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.changeCategory)"
              type="button"
              :disabled="categoryStore.featuredBusy"
              class="px-2 py-1 text-xs font-medium text-red-700 bg-red-50 rounded hover:bg-red-100 transition-colors disabled:opacity-50"
              @click="toggleFeatured(item.id, false)"
            >
              Unfeature
            </button>
          </li>
        </ul>
      </section>

      <section>
        <h4 class="text-sm font-medium text-gray-900 mb-1">Icons & featured state</h4>
        <p class="text-xs text-gray-500 mb-2">
          A category needs a valid featured icon before it can be featured. The icon is kept
          when the category is unfeatured.
        </p>

        <div class="flex flex-wrap items-end gap-3">
          <div class="w-64">
            <FormSelect
              v-model="pickedId"
              label="Category"
              :options="pickerOptions"
              placeholder="Pick a category"
            />
          </div>

          <template v-if="pickedCategory">
            <img
              v-if="pickedCategory.featured_icon"
              :src="pickedCategory.featured_icon"
              :alt="`${pickedCategory.name} icon`"
              width="40"
              height="40"
              loading="lazy"
              decoding="async"
              class="w-10 h-10 rounded object-cover bg-gray-100"
            />
            <button
              v-if="can(ADMIN_PERMISSIONS.changeCategory)"
              type="button"
              :disabled="categoryStore.featuredBusy"
              class="px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100 transition-colors disabled:opacity-50"
              @click="openIconPicker"
            >
              {{ pickedCategory.featured_icon ? 'Replace icon' : 'Upload icon' }}
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.changeCategory)"
              type="button"
              :disabled="categoryStore.featuredBusy || !pickedCategory.featured_icon || pickedFeatured"
              class="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              :title="pickedFeatured ? 'Unfeature the category before removing its icon' : ''"
              @click="pickedId && categoryStore.deleteFeaturedIcon(Number(pickedId))"
            >
              Remove icon
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.changeCategory)"
              type="button"
              :disabled="categoryStore.featuredBusy"
              class="px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
              @click="pickedId && toggleFeatured(Number(pickedId), !pickedFeatured)"
            >
              {{ pickedFeatured ? 'Unfeature' : 'Feature' }}
            </button>
            <p class="text-xs text-gray-400">
              {{ pickedFeatured ? 'Currently featured' : 'Not featured' }} ·
              {{ pickedCategory.featured_icon ? 'has icon' : 'no icon yet' }}
            </p>
          </template>
        </div>

        <input
          ref="iconInput"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          class="hidden"
          @change="handleIconChange"
        />
      </section>
    </div>

    <template #actions>
      <button
        type="submit"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
      >
        Done
      </button>
    </template>
  </FormModal>
</template>
