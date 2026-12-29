import http from './http'
import type {
  CompanySettings,
  CompanySettingsRequest,
  PublicCompanySettings
} from './types'

function toFormData(data: object): FormData {
  const form = new FormData()
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (value instanceof File) form.append(key, value)
    else form.append(key, String(value))
  })
  return form
}

/**
 * The seller's own details (name, contact, tax id, logo) that documents and
 * emails print. Exactly one row exists; it is created empty on first access.
 */
export const companySettingsApi = {
  /**
   * The storefront-safe subset (name, website, logo) — public, works
   * signed-out (`skipAuth`), and never carries address/contact/tax.
   * Used by the footer's company block (issue #159).
   */
  async getPublic(): Promise<PublicCompanySettings> {
    return http.get<PublicCompanySettings>('/api/v1/company-settings/public/', { skipAuth: true })
  },

  async get(): Promise<CompanySettings> {
    return http.get<CompanySettings>('/api/v1/company-settings/')
  },

  /** Partial update of the stored values. */
  async update(data: CompanySettingsRequest): Promise<CompanySettings> {
    return http.patch<CompanySettings>('/api/v1/company-settings/', data)
  },

  /** `multipart/form-data` with a single `logo` file; format/size refusals come back as field errors. */
  async uploadLogo(logo: File): Promise<CompanySettings> {
    return http.postForm<CompanySettings>('/api/v1/company-settings/logo/', toFormData({ logo }))
  },

  /** Removes the stored logo (204). */
  async removeLogo(): Promise<void> {
    await http.delete<void>('/api/v1/company-settings/logo/')
  }
}

export default companySettingsApi
