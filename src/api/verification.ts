import http from './http'
import type {
  EmailVerificationConfirmRequest,
  EmailVerificationStatus,
  PhoneVerificationConfirmRequest,
  PhoneVerificationStatus,
  VerificationMessageResponse
} from './types'

export const verificationApi = {
  /** The email address on file and whether it is verified. */
  async emailStatus(): Promise<EmailVerificationStatus> {
    return http.get<EmailVerificationStatus>('/api/v1/auth/email-verification/status/')
  },

  /**
   * Sends the verification mail. `400` when the account has no email or it
   * is already verified; `429` when a request was made in the last 5 minutes.
   */
  async requestEmailVerification(): Promise<VerificationMessageResponse> {
    return http.post<VerificationMessageResponse>('/api/v1/auth/email-verification/request/')
  },

  /** The phone number on file and whether it is verified. */
  async phoneStatus(): Promise<PhoneVerificationStatus> {
    return http.get<PhoneVerificationStatus>('/api/v1/auth/phone-verification/status/')
  },

  /**
   * Sends a 6-digit SMS code. `400` when the account has no phone or it is
   * already verified; `429` on the 2-minute resend and 5-per-hour limits.
   */
  async requestPhoneVerification(): Promise<VerificationMessageResponse> {
    return http.post<VerificationMessageResponse>('/api/v1/auth/phone-verification/request/')
  },

  /** Confirms the latest code; `400` on an unknown, expired or locked code. */
  async confirmPhoneVerification(data: PhoneVerificationConfirmRequest): Promise<VerificationMessageResponse> {
    return http.post<VerificationMessageResponse>('/api/v1/auth/phone-verification/confirm/', data)
  },

  // ── Email verification confirm (issue #107, /verify-email) ───
  // BEGIN blog-account verify-email
  /**
   * Completes the emailed verification link (`/verify-email?token=…`).
   * Open to guests: the link is the credential. `400` on an unknown,
   * expired or already used token.
   */
  async confirmEmailVerification(data: EmailVerificationConfirmRequest): Promise<VerificationMessageResponse> {
    return http.post<VerificationMessageResponse>('/api/v1/auth/email-verification/confirm/', data, {
      skipAuth: true
    })
  }
  // END blog-account verify-email
}

export default verificationApi
