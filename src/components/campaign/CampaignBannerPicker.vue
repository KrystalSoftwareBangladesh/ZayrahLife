<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import { bannersApi, placementsApi } from '@/api/banners'
import type { BannerCreateRequest, BannerPlacement, CampaignBannerRef } from '@/api/types'
import { formatApiError } from '@/utils/apiErrors'

const props = withDefaults(defineProps<{
  /** The ids of the banners the campaign links. */
  modelValue: number[]
  /** Already-linked banners (edit); they are not part of the `available/` list. */
  campaignBanners?: CampaignBannerRef[]
  disabled?: boolean
}>(), {
  campaignBanners: () => [],
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [ids: number[]]
}>()

interface BannerOption {
  id: number
  title: string
  image: string
}

const options = ref<BannerOption[]>([])
const loading = ref(false)
const loadError = ref('')

const placements = ref<BannerPlacement[]>([])
const showCreate = ref(false)
const creating = ref(false)
const createError = ref('')
const createForm = ref({
  title: '',
  placement: '',
  ctaText: '',
  ctaUrl: '',
  image: null as File | null
})

const creatingPlacement = ref(false)
const placementError = ref('')
const placementForm = ref({ name: '', code: '' })

const placementChoices = computed(() =>
  placements.value.map(placement => ({
    value: String(placement.id),
    label: placement.code ? `${placement.name} (${placement.code})` : placement.name
  }))
)

function load(): void {
  loading.value = true
  loadError.value = ''
  void Promise.all([bannersApi.available({ page_size: 100 }), placementsApi.list({ page_size: 100 })])
    .then(([available, placementPage]) => {
      const linked: BannerOption[] = props.campaignBanners.map(banner => ({
        id: banner.id,
        title: banner.title || `Banner #${banner.id}`,
        image: ''
      }))
      const rest: BannerOption[] = available
        .filter(banner => !linked.some(option => option.id === banner.id))
        .map(banner => ({ id: banner.id, title: banner.title || `Banner #${banner.id}`, image: banner.image ?? '' }))
      options.value = [...linked, ...rest]
      placements.value = placementPage.results ?? []
      if (options.value.length === 0) showCreate.value = true
    })
    .catch(err => {
      loadError.value = formatApiError(err, 'Failed to load banners')
    })
    .finally(() => {
      loading.value = false
    })
}

function toggle(id: number): void {
  if (props.disabled) return
  const selected = props.modelValue.includes(id)
    ? props.modelValue.filter(value => value !== id)
    : [...props.modelValue, id]
  emit('update:modelValue', selected)
}

function handleImageChange(event: Event): void {
  const input = event.target as HTMLInputElement
  createForm.value.image = input.files?.[0] ?? null
}

function resetCreateForm(): void {
  createForm.value = { title: '', placement: createForm.value.placement, ctaText: '', ctaUrl: '', image: null }
  createError.value = ''
}

async function createPlacement(): Promise<void> {
  placementError.value = ''
  const name = placementForm.value.name.trim()
  const code = placementForm.value.code.trim()
  if (!name || !code) {
    placementError.value = 'A placement needs a name and a code.'
    return
  }
  creatingPlacement.value = true
  try {
    const placement = await placementsApi.create({ name, code })
    placements.value.push(placement)
    createForm.value.placement = String(placement.id)
    placementForm.value = { name: '', code: '' }
  } catch (err) {
    placementError.value = formatApiError(err, 'Failed to create the placement')
  } finally {
    creatingPlacement.value = false
  }
}

async function createBanner(): Promise<void> {
  createError.value = ''
  const image = createForm.value.image
  if (!image) {
    createError.value = 'A banner needs an image.'
    return
  }
  if (!createForm.value.placement) {
    createError.value = 'A banner needs a placement.'
    return
  }
  creating.value = true
  try {
    const request: BannerCreateRequest = {
      placement: Number(createForm.value.placement),
      image
    }
    const title = createForm.value.title.trim()
    if (title) request.title = title
    const ctaText = createForm.value.ctaText.trim()
    if (ctaText) request.cta_text = ctaText
    const ctaUrl = createForm.value.ctaUrl.trim()
    if (ctaUrl) request.cta_url = ctaUrl

    const banner = await bannersApi.create(request)
    options.value.push({ id: banner.id, title: banner.title || `Banner #${banner.id}`, image: banner.image ?? '' })
    emit('update:modelValue', [...props.modelValue, banner.id])
    resetCreateForm()
    showCreate.value = false
  } catch (err) {
    createError.value = formatApiError(err, 'Failed to create the banner')
  } finally {
    creating.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-2">
      <label class="block text-sm font-medium text-gray-700">Banners</label>
      <button
        v-if="options.length > 0"
        type="button"
        class="px-3 py-1 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700"
        @click="showCreate = !showCreate"
      >
        {{ showCreate ? 'Hide' : 'Create Banner' }}
      </button>
    </div>
    <p class="text-xs text-gray-500 mb-3">
      Shown with this campaign. The list offers banners not yet used by another
      campaign, plus the ones already linked here.
    </p>

    <p v-if="loadError" class="text-sm text-red-600 mb-3">{{ loadError }}</p>
    <p v-else-if="loading" class="text-sm text-gray-500 mb-3">Loading banners…</p>

    <div v-if="options.length > 0" class="space-y-2 mb-3">
      <label
        v-for="option in options"
        :key="option.id"
        class="flex items-center gap-3 p-2 border border-gray-200 rounded-lg cursor-pointer"
        :class="disabled ? 'opacity-60' : 'hover:border-primary-300'"
      >
        <input
          type="checkbox"
          :checked="modelValue.includes(option.id)"
          :disabled="disabled"
          class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          @change="toggle(option.id)"
        />
        <img
          v-if="option.image"
          :src="option.image"
          alt=""
          class="w-16 h-10 object-cover rounded"
          loading="lazy"
          decoding="async"
        />
        <span class="text-sm text-gray-700">{{ option.title }}</span>
      </label>
    </div>

    <p v-else-if="!loading && !loadError" class="text-sm text-gray-500 mb-3">
      No banners available yet — create one below to link it to the campaign.
    </p>

    <div v-if="showCreate" class="p-3 border border-gray-200 rounded-lg space-y-3">
      <p class="text-sm font-medium text-gray-700">New banner</p>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Image</label>
          <input
            type="file"
            accept="image/*"
            :disabled="creating"
            class="block w-full text-sm text-gray-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
            @change="handleImageChange"
          />
        </div>
        <FormInput
          v-model="createForm.title"
          label="Title"
          placeholder="Shown to staff in this picker"
          :disabled="creating"
        />
      </div>

      <template v-if="placementChoices.length > 0">
        <FormSelect
          v-model="createForm.placement"
          label="Placement"
          :options="placementChoices"
          placeholder="Where the banner shows"
          :disabled="creating"
        />
      </template>

      <div v-else class="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
        <p class="text-sm text-amber-800">
          A banner needs a placement — there is none yet, so create the first one.
        </p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FormInput
            v-model="placementForm.name"
            label="Placement name"
            placeholder="Home hero"
            :disabled="creatingPlacement"
          />
          <FormInput
            v-model="placementForm.code"
            label="Placement code"
            placeholder="home-hero"
            :disabled="creatingPlacement"
          />
        </div>
        <p v-if="placementError" class="text-sm text-red-600">{{ placementError }}</p>
        <button
          type="button"
          :disabled="creatingPlacement"
          class="px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700 disabled:opacity-50"
          @click="createPlacement"
        >
          {{ creatingPlacement ? 'Creating…' : 'Create Placement' }}
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <FormInput
          v-model="createForm.ctaText"
          label="Button text"
          placeholder="Shop now"
          :disabled="creating"
        />
        <FormInput
          v-model="createForm.ctaUrl"
          label="Button link"
          placeholder="/products/ or https://…"
          :disabled="creating"
        />
      </div>

      <p v-if="createError" class="text-sm text-red-600">{{ createError }}</p>

      <div class="flex justify-end">
        <button
          type="button"
          :disabled="creating"
          class="px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded hover:bg-primary-700 disabled:opacity-50"
          @click="createBanner"
        >
          {{ creating ? 'Creating…' : 'Create Banner' }}
        </button>
      </div>
    </div>
  </div>
</template>
