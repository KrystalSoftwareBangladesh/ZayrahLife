import { computed, ref } from 'vue'
import { customersApi } from '@/api/customers'
import { verificationApi } from '@/api/verification'
import type {
  EmailVerificationStatus,
  PhoneVerificationStatus,
  SmsMarketingPreferences
} from '@/api/types'
import { formatApiError } from '@/utils/apiErrors'

const PHONE_CODE_PATTERN = /^\d{6}$/

/**
 * Account verification and contact preferences (issue #95).
 *
 * Every action surfaces the backend message through `formatApiError`, so
 * rate limits ("please wait 2 minutes before requesting another", "try
 * again in an hour", …) reach the user verbatim. The phone status is
 * refetched after a successful confirmation so the card never shows a
 * stale state.
 */
export function useContactVerification() {
  // ── Email verification ─────────────────────────────────────────

  const emailStatus = ref<EmailVerificationStatus | null>(null)
  const emailLoading = ref(false)
  const emailSending = ref(false)
  const emailError = ref('')
  const emailSuccess = ref('')

  // ── Phone verification ─────────────────────────────────────────

  const phoneStatus = ref<PhoneVerificationStatus | null>(null)
  const phoneLoading = ref(false)
  const phoneSending = ref(false)
  const phoneConfirming = ref(false)
  const phoneError = ref('')
  const phoneSuccess = ref('')
  const codeFormOpen = ref(false)
  const code = ref('')
  const codeError = ref('')

  // ── Promotional SMS preference ──────────────────────────────────

  const smsPreferences = ref<SmsMarketingPreferences | null>(null)
  const smsLoading = ref(false)
  const smsSaving = ref(false)
  const smsError = ref('')
  const smsSuccess = ref('')

  const emailVerified = computed(() => emailStatus.value?.email_verified ?? false)
  const phoneVerified = computed(() => phoneStatus.value?.phone_verified ?? false)

  /** `you` / `our team` for the "last changed" line; empty when unknown. */
  const smsChangedByLabel = computed(() => {
    const by = smsPreferences.value?.sms_marketing_changed_by
    if (by === 'CUSTOMER') return 'you'
    if (by === 'STAFF') return 'our team'
    return ''
  })

  /** The toggle is the inverse of the API's opt-out flag. */
  const smsOptIn = computed<boolean>({
    get: () => !(smsPreferences.value?.sms_marketing_opt_out ?? false),
    set: (value: boolean) => {
      void saveSmsOptOut(!value)
    }
  })

  async function loadEmailStatus(): Promise<void> {
    emailLoading.value = true
    emailError.value = ''
    try {
      emailStatus.value = await verificationApi.emailStatus()
    } catch (err) {
      emailStatus.value = null
      emailError.value = formatApiError(err, 'Failed to load your email verification status')
    } finally {
      emailLoading.value = false
    }
  }

  async function loadPhoneStatus(): Promise<void> {
    phoneLoading.value = true
    phoneError.value = ''
    try {
      phoneStatus.value = await verificationApi.phoneStatus()
    } catch (err) {
      phoneStatus.value = null
      phoneError.value = formatApiError(err, 'Failed to load your phone verification status')
    } finally {
      phoneLoading.value = false
    }
  }

  async function loadSmsPreferences(): Promise<void> {
    smsLoading.value = true
    smsError.value = ''
    try {
      smsPreferences.value = await customersApi.getSmsPreferences()
    } catch (err) {
      smsPreferences.value = null
      smsError.value = formatApiError(err, 'Failed to load your SMS preference')
    } finally {
      smsLoading.value = false
    }
  }

  /**
   * Re-reads only the two verification statuses. After a contact field is set
   * (issue #161) or a verification completes in another tab, this flips the
   * cards to the API's state without touching the SMS preference.
   */
  async function refreshStatuses(): Promise<void> {
    await Promise.all([loadEmailStatus(), loadPhoneStatus()])
  }

  /** Loads all three cards at once; the profile page calls this on mount. */
  async function load(): Promise<void> {
    await Promise.all([refreshStatuses(), loadSmsPreferences()])
  }

  async function sendEmailVerification(): Promise<void> {
    emailError.value = ''
    emailSuccess.value = ''
    emailSending.value = true
    try {
      const response = await verificationApi.requestEmailVerification()
      emailSuccess.value = response.message || 'Verification email sent.'
    } catch (err) {
      emailError.value = formatApiError(err, 'Failed to send the verification email')
    } finally {
      emailSending.value = false
    }
  }

  async function sendPhoneCode(): Promise<void> {
    phoneError.value = ''
    phoneSuccess.value = ''
    phoneSending.value = true
    try {
      const response = await verificationApi.requestPhoneVerification()
      phoneSuccess.value = response.message || 'Verification code sent.'
      codeFormOpen.value = true
    } catch (err) {
      phoneError.value = formatApiError(err, 'Failed to send the verification code')
    } finally {
      phoneSending.value = false
    }
  }

  /** Reveals the code entry without sending a new SMS (an earlier code may still be active). */
  function openCodeForm(): void {
    codeError.value = ''
    codeFormOpen.value = true
  }

  function closeCodeForm(): void {
    codeFormOpen.value = false
    code.value = ''
    codeError.value = ''
  }

  async function confirmPhoneCode(): Promise<void> {
    phoneError.value = ''
    phoneSuccess.value = ''
    codeError.value = ''

    const entered = code.value.trim()
    if (!PHONE_CODE_PATTERN.test(entered)) {
      codeError.value = 'Enter the 6-digit code.'
      return
    }

    phoneConfirming.value = true
    try {
      const response = await verificationApi.confirmPhoneVerification({ code: entered })
      phoneSuccess.value = response.message || 'Phone number verified successfully.'
      closeCodeForm()
      // Refresh the status so the card flips to "Verified" from the API.
      await loadPhoneStatus()
    } catch (err) {
      codeError.value = formatApiError(err, 'Failed to confirm the code')
    } finally {
      phoneConfirming.value = false
    }
  }

  async function saveSmsOptOut(optOut: boolean): Promise<void> {
    smsError.value = ''
    smsSuccess.value = ''
    smsSaving.value = true
    try {
      smsPreferences.value = await customersApi.updateSmsPreferences({ sms_marketing_opt_out: optOut })
      smsSuccess.value = 'Your SMS preference has been saved.'
    } catch (err) {
      smsError.value = formatApiError(err, 'Failed to save your SMS preference')
    } finally {
      smsSaving.value = false
    }
  }

  return {
    emailStatus,
    emailLoading,
    emailSending,
    emailError,
    emailSuccess,
    emailVerified,
    phoneStatus,
    phoneLoading,
    phoneSending,
    phoneConfirming,
    phoneError,
    phoneSuccess,
    phoneVerified,
    codeFormOpen,
    code,
    codeError,
    smsPreferences,
    smsLoading,
    smsSaving,
    smsError,
    smsSuccess,
    smsChangedByLabel,
    smsOptIn,
    load,
    refreshStatuses,
    sendEmailVerification,
    sendPhoneCode,
    openCodeForm,
    closeCodeForm,
    confirmPhoneCode
  }
}
