<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import FormModal from '@/components/admin/FormModal.vue'
import type { CmsPageCreateRequest, CmsPageDetail, CmsPageUpdateRequest, CmsTemplateKey } from '@/api/types'

const props = defineProps<{
  show: boolean
  page: CmsPageDetail | null
  submitting: boolean
  error: string
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: CmsPageCreateRequest | CmsPageUpdateRequest]
}>()

const TEMPLATE_OPTIONS = [
  { value: 'blank', label: 'Blank' },
  { value: 'landing', label: 'Landing' },
  { value: 'about', label: 'About' },
  { value: 'contact', label: 'Contact' },
  { value: 'campaign', label: 'Campaign' }
]

const form = reactive({
  title: '',
  slug: '',
  template_key: 'blank' as CmsTemplateKey,
  seo_title: '',
  seo_description: '',
  meta_keywords: '',
  og_title: '',
  og_description: '',
  og_image: '',
  canonical_url: '',
  seo_noindex: false,
  seo_nofollow: false
})

const fieldError = ref('')

watch(
  () => props.show,
  visible => {
    if (!visible) return
    fieldError.value = ''
    const page = props.page
    form.title = page?.title ?? ''
    form.slug = page?.slug ?? ''
    form.template_key = page?.template_key ?? 'blank'
    form.seo_title = page?.seo_title ?? ''
    form.seo_description = page?.seo_description ?? ''
    form.meta_keywords = page?.meta_keywords ?? ''
    form.og_title = page?.og_title ?? ''
    form.og_description = page?.og_description ?? ''
    form.og_image = page?.og_image != null ? String(page.og_image) : ''
    form.canonical_url = page?.canonical_url ?? ''
    form.seo_noindex = page?.seo_noindex ?? false
    form.seo_nofollow = page?.seo_nofollow ?? false
  }
)

const handleSubmit = () => {
  const title = form.title.trim()
  const slug = form.slug.trim()
  if (!title) {
    fieldError.value = 'Title is required'
    return
  }
  if (!slug) {
    fieldError.value = 'Slug is required'
    return
  }
  if (!/^[-\w]+$/.test(slug)) {
    fieldError.value = 'Slug may contain letters, numbers, dashes and underscores only'
    return
  }
  fieldError.value = ''

  // Optional fields are omitted when blank — the backend validates
  // `canonical_url` as a URI and rejects an empty string.
  const payload: CmsPageCreateRequest = { title, slug, template_key: form.template_key }
  if (form.seo_title.trim()) payload.seo_title = form.seo_title.trim()
  if (form.seo_description.trim()) payload.seo_description = form.seo_description.trim()
  if (form.meta_keywords.trim()) payload.meta_keywords = form.meta_keywords.trim()
  if (form.og_title.trim()) payload.og_title = form.og_title.trim()
  if (form.og_description.trim()) payload.og_description = form.og_description.trim()
  if (form.og_image.trim()) payload.og_image = Number(form.og_image)
  if (form.canonical_url.trim()) payload.canonical_url = form.canonical_url.trim()
  payload.seo_noindex = form.seo_noindex
  payload.seo_nofollow = form.seo_nofollow

  emit('submit', payload as CmsPageCreateRequest | CmsPageUpdateRequest)
}
</script>

<template>
  <FormModal
    :show="show"
    :title="page ? `Edit page — ${page.title}` : 'New page'"
    size="lg"
    @close="emit('close')"
    @submit="handleSubmit"
  >
    <div class="space-y-4">
      <FormInput v-model="form.title" label="Title" placeholder="About us" />
      <FormInput v-model="form.slug" label="Slug" placeholder="about-us" />
      <FormSelect
        v-model="form.template_key"
        label="Template"
        :options="TEMPLATE_OPTIONS"
        placeholder="Select a template"
      />

      <div class="border-t border-gray-200 pt-4">
        <p class="text-sm font-semibold text-gray-700 mb-3">SEO</p>
        <div class="space-y-4">
          <FormInput v-model="form.seo_title" label="SEO title" placeholder="Shown as the search-result headline" />
          <FormInput v-model="form.seo_description" label="SEO description" placeholder="Search-result summary" />
          <FormInput v-model="form.meta_keywords" label="Meta keywords" />
          <FormInput v-model="form.og_title" label="OG title" placeholder="Social-share title" />
          <FormInput v-model="form.og_description" label="OG description" placeholder="Social-share summary" />
          <FormInput v-model="form.og_image" label="OG image (media image id)" placeholder="e.g. 12" />
          <FormInput v-model="form.canonical_url" label="Canonical URL" placeholder="https://…" />
          <div class="flex gap-6">
            <label class="flex items-center gap-2 text-sm text-gray-700">
              <input
                v-model="form.seo_noindex"
                type="checkbox"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              noindex
            </label>
            <label class="flex items-center gap-2 text-sm text-gray-700">
              <input
                v-model="form.seo_nofollow"
                type="checkbox"
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              nofollow
            </label>
          </div>
        </div>
      </div>

      <p v-if="fieldError" class="text-sm text-red-600">{{ fieldError }}</p>
      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    </div>

    <template #actions>
      <button
        type="button"
        class="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        :disabled="submitting"
        class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-60"
      >
        {{ submitting ? 'Saving…' : 'Save' }}
      </button>
    </template>
  </FormModal>
</template>
