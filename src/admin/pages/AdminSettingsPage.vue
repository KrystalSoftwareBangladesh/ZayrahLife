<script setup lang="ts">
import { formatDateTime as formatDateTimeValue } from '@/utils/format'
import { onMounted, reactive, ref, watch } from 'vue'
import FormInput from '@/components/admin/FormInput.vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import { useSettingsStore } from '@/stores/admin/settingsStore'
import type { CompanySettingsRequest } from '@/api/types'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

const settingsStore = useSettingsStore()
// Permission seam (issue #170): every company-settings op (including the
// read) needs meta_api.manage_company_settings.
const { can } = useAdminPermissions()

const form = reactive({
  name: '',
  address: '',
  phone: '',
  email: '',
  website: '',
  taxIdLabel: '',
  taxId: '',
  invoiceFooterNote: ''
})
const formError = ref('')
const notice = ref('')
const logoFile = ref<File | null>(null)
const removeLogoConfirmOpen = ref(false)

const fillForm = () => {
  const settings = settingsStore.settings
  form.name = settings?.name ?? ''
  form.address = settings?.address ?? ''
  form.phone = settings?.phone ?? ''
  form.email = settings?.email ?? ''
  form.website = settings?.website ?? ''
  form.taxIdLabel = settings?.tax_id_label ?? ''
  form.taxId = settings?.tax_id ?? ''
  form.invoiceFooterNote = settings?.invoice_footer_note ?? ''
}

onMounted(async () => {
  await settingsStore.fetchSettings()
  fillForm()
})

watch(() => settingsStore.settings, fillForm)

const payload = (): CompanySettingsRequest => ({
  name: form.name.trim(),
  address: form.address.trim(),
  phone: form.phone.trim(),
  email: form.email.trim(),
  website: form.website.trim(),
  tax_id_label: form.taxIdLabel.trim(),
  tax_id: form.taxId.trim(),
  invoice_footer_note: form.invoiceFooterNote.trim()
})

const save = async () => {
  formError.value = ''
  notice.value = ''
  const result = await settingsStore.saveSettings(payload())
  if (result.success) notice.value = 'Company settings saved.'
  else formError.value = result.error || 'Failed to save the company settings'
}

const handleLogoFile = (event: Event) => {
  const target = event.target as HTMLInputElement
  logoFile.value = target.files?.[0] ?? null
}

const uploadLogo = async () => {
  if (!logoFile.value) {
    formError.value = 'Choose a logo image to upload.'
    return
  }
  formError.value = ''
  notice.value = ''
  const result = await settingsStore.uploadLogo(logoFile.value)
  if (result.success) {
    notice.value = 'Logo uploaded.'
    logoFile.value = null
  } else {
    formError.value = result.error || 'Failed to upload the logo'
  }
}

const removeLogo = async () => {
  removeLogoConfirmOpen.value = false
  formError.value = ''
  notice.value = ''
  const result = await settingsStore.removeLogo()
  if (result.success) notice.value = 'Logo removed.'
  else formError.value = result.error || 'Failed to remove the logo'
}

const formatDateTime = (value: string | null | undefined) => formatDateTimeValue(value, { fallback: '-' })
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Company Settings</h1>
        <p class="text-gray-500 mt-1">The details documents and emails print</p>
      </div>
    </div>

    <div v-if="settingsStore.error || formError" class="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
      {{ formError || settingsStore.error }}
    </div>
    <div v-if="notice" class="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
      {{ notice }}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 class="text-lg font-semibold text-gray-900 mb-4">Company details</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormInput v-model="form.name" label="Company name" placeholder="ZayrahLife" />
          <FormInput v-model="form.phone" label="Phone" placeholder="+880..." />
          <FormInput v-model="form.email" label="Email" type="email" placeholder="hello@example.com" />
          <FormInput v-model="form.website" label="Website" placeholder="https://example.com" />
          <div class="md:col-span-2">
            <label class="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <textarea
              v-model="form.address"
              rows="3"
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              placeholder="Street, city, country"
            ></textarea>
          </div>
          <FormInput v-model="form.taxIdLabel" label="Tax ID label" placeholder="e.g. BIN / VAT / TIN" />
          <FormInput v-model="form.taxId" label="Tax ID" placeholder="Tax registration number" />
          <div class="md:col-span-2">
            <FormInput
              v-model="form.invoiceFooterNote"
              label="Invoice footer note"
              placeholder="Printed at the bottom of every invoice"
            />
          </div>
        </div>

        <div class="mt-6 flex justify-end">
          <button
            v-if="can(ADMIN_PERMISSIONS.manageCompanySettings)"
            class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
            :disabled="settingsStore.saving || settingsStore.loading"
            @click="save"
          >
            {{ settingsStore.saving ? 'Saving...' : 'Save Settings' }}
          </button>
        </div>
      </div>

      <div class="space-y-6">
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 class="text-lg font-semibold text-gray-900 mb-4">Logo</h2>
          <div class="flex items-center justify-center h-32 border border-dashed border-gray-300 rounded-lg bg-gray-50 mb-4">
            <!-- issue #179: contained preview in a fixed-height slot; the
                 uploaded logo's ratio is unknown so the box is height-capped. -->
            <img
              v-if="settingsStore.settings?.logo_url"
              :src="settingsStore.settings.logo_url"
              alt="Company logo"
              loading="lazy"
              decoding="async"
              class="max-h-28 max-w-full object-contain"
            />
            <p v-else class="text-sm text-gray-400">No logo uploaded</p>
          </div>
          <input
            type="file"
            accept="image/*"
            class="block w-full text-sm text-gray-700 mb-3"
            @change="handleLogoFile"
          />
          <div class="flex gap-2">
            <button
              v-if="can(ADMIN_PERMISSIONS.manageCompanySettings)"
              class="flex-1 px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
              :disabled="settingsStore.saving || !logoFile"
              @click="uploadLogo"
            >
              {{ settingsStore.saving ? 'Uploading...' : 'Upload Logo' }}
            </button>
            <button
              v-if="can(ADMIN_PERMISSIONS.manageCompanySettings)"
              class="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-60"
              :disabled="settingsStore.saving || !settingsStore.settings?.logo_url"
              @click="removeLogoConfirmOpen = true"
            >
              Remove
            </button>
          </div>
        </div>

        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 class="text-lg font-semibold text-gray-900 mb-1">What documents print</h2>
          <p class="text-sm text-gray-500 mb-4">The stored values with the store's fallbacks applied.</p>
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Name</dt>
              <dd class="text-gray-900 text-right">{{ settingsStore.settings?.effective.name || '—' }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Address</dt>
              <dd class="text-gray-900 text-right">{{ settingsStore.settings?.effective.address || '—' }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Phone</dt>
              <dd class="text-gray-900 text-right">{{ settingsStore.settings?.effective.phone || '—' }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Email</dt>
              <dd class="text-gray-900 text-right">{{ settingsStore.settings?.effective.email || '—' }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Website</dt>
              <dd class="text-gray-900 text-right">{{ settingsStore.settings?.effective.website || '—' }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Tax ID</dt>
              <dd class="text-gray-900 text-right">
                {{ settingsStore.settings?.effective.tax_id
                  ? `${settingsStore.settings.effective.tax_id_label || 'Tax ID'}: ${settingsStore.settings.effective.tax_id}`
                  : '—' }}
              </dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-gray-500">Logo</dt>
              <dd class="text-gray-900 text-right">{{ settingsStore.settings?.effective.has_logo ? 'On file' : 'None' }}</dd>
            </div>
            <div class="flex justify-between gap-4 pt-2 border-t border-gray-100">
              <dt class="text-gray-500">Last updated</dt>
              <dd class="text-gray-900 text-right">{{ formatDateTime(settingsStore.settings?.updated_at) }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>

    <ConfirmModal
      :show="removeLogoConfirmOpen"
      title="Remove Logo"
      message="Remove the company logo from the storefront and printed documents?"
      confirm-text="Remove"
      @confirm="removeLogo"
      @cancel="removeLogoConfirmOpen = false"
    />
  </div>
</template>
