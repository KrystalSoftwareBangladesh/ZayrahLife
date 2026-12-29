import { defineStore } from 'pinia'
import { ref } from 'vue'
import { companySettingsApi } from '@/api/companySettings'
import { formatApiError } from '@/utils/apiErrors'
import type { CompanySettings, CompanySettingsRequest } from '@/api/types'

export interface SettingsActionResult<T> {
  success: boolean
  error?: string
  result?: T
}

/** The company settings singleton: stored fields, logo and the resolved `effective` values. */
export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<CompanySettings | null>(null)
  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  async function fetchSettings(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      settings.value = await companySettingsApi.get()
    } catch (err) {
      error.value = formatApiError(err, 'Failed to load the company settings')
    } finally {
      loading.value = false
    }
  }

  async function saveSettings(data: CompanySettingsRequest): Promise<SettingsActionResult<CompanySettings>> {
    saving.value = true
    error.value = null
    try {
      settings.value = await companySettingsApi.update(data)
      return { success: true, result: settings.value }
    } catch (err) {
      const message = formatApiError(err, 'Failed to save the company settings')
      error.value = message
      return { success: false, error: message }
    } finally {
      saving.value = false
    }
  }

  /** Logo upload is multipart; format/size refusals surface as readable field errors. */
  async function uploadLogo(logo: File): Promise<SettingsActionResult<CompanySettings>> {
    saving.value = true
    error.value = null
    try {
      settings.value = await companySettingsApi.uploadLogo(logo)
      return { success: true, result: settings.value }
    } catch (err) {
      const message = formatApiError(err, 'Failed to upload the logo')
      error.value = message
      return { success: false, error: message }
    } finally {
      saving.value = false
    }
  }

  async function removeLogo(): Promise<SettingsActionResult<void>> {
    saving.value = true
    error.value = null
    try {
      await companySettingsApi.removeLogo()
      if (settings.value) {
        settings.value = {
          ...settings.value,
          logo_url: null,
          effective: { ...settings.value.effective, has_logo: false }
        }
      }
      return { success: true }
    } catch (err) {
      const message = formatApiError(err, 'Failed to remove the logo')
      error.value = message
      return { success: false, error: message }
    } finally {
      saving.value = false
    }
  }

  return {
    settings,
    loading,
    saving,
    error,
    fetchSettings,
    saveSettings,
    uploadLogo,
    removeLogo
  }
})
