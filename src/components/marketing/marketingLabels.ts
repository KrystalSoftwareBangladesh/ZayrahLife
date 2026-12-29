/**
 * Shared labels and option lists for the marketing (email/SMS) admin screens.
 * Every value here mirrors a backend enum or skip reason — the wording is the
 * backend's own help text, so the admin UI and the API stay in step.
 */
import type { MessageLogStatus } from '@/api/types'

export interface MarketingOption<T extends string | number = string> {
  value: T
  label: string
}

export type MessageChannel = 'email' | 'sms'

export const MESSAGE_CAMPAIGN_STATUS_OPTIONS: Array<MarketingOption> = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'SENDING', label: 'Sending' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' }
]

/** Log status codes: 1 Pending, 2 Processing, 3 Sent, 4 Failed. */
export const MESSAGE_LOG_STATUS_OPTIONS: Array<MarketingOption<MessageLogStatus>> = [
  { value: 1, label: 'Pending' },
  { value: 2, label: 'Processing' },
  { value: 3, label: 'Sent' },
  { value: 4, label: 'Failed' }
]

export const MESSAGE_SUMMARY_PERIOD_OPTIONS: Array<MarketingOption> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' }
]

export const MESSAGE_AUDIENCE_OPTIONS: Array<MarketingOption> = [
  { value: 'ALL', label: 'All customers' },
  { value: 'SELECTED', label: 'Selected customers' },
  { value: 'NONE', label: 'Imported lists only (no customers)' }
]

export const EMAIL_TYPE_OPTIONS: Array<MarketingOption> = [
  { value: 'WELCOME', label: 'Welcome' },
  { value: 'EMAIL_VERIFICATION', label: 'Email Verification' },
  { value: 'PASSWORD_RESET', label: 'Password Reset' },
  { value: 'PASSWORD_CHANGED', label: 'Password Changed' },
  { value: 'ORDER_CONFIRMATION', label: 'Order Confirmation' },
  { value: 'ORDER_CANCELLED', label: 'Order Cancelled' },
  { value: 'ORDER_SHIPPED', label: 'Order Shipped' },
  { value: 'ORDER_PLACED_NOTIFICATION', label: 'Order Placed Notification' },
  { value: 'ORDER_CANCELLED_NOTIFICATION', label: 'Order Cancelled Notification' },
  { value: 'CAMPAIGN', label: 'Campaign' },
  { value: 'TEST', label: 'Test' }
]

export const SMS_TYPE_OPTIONS: Array<MarketingOption> = [
  { value: 'TEST', label: 'Test' },
  { value: 'PHONE_VERIFICATION', label: 'Phone Verification' },
  { value: 'WELCOME', label: 'Welcome' },
  { value: 'CAMPAIGN', label: 'Campaign' }
]

export const SMS_SENDER_TYPE_OPTIONS: Array<MarketingOption> = [
  { value: 'MASKED', label: 'Masked (sender ID)' },
  { value: 'NON_MASKED', label: 'Non-masked (gateway number)' }
]

/** Why a recipient was skipped, as the backend words it. */
export const EMAIL_SKIP_REASON_LABELS: Record<string, string> = {
  OPTED_OUT: 'Opted out of promotional email',
  INACTIVE: 'Inactive customer',
  NO_EMAIL: 'No email address',
  INVALID_EMAIL: 'Invalid email address',
  DUPLICATE: 'Same address as another recipient',
  DO_NOT_MESSAGE: 'On the do-not-email list'
}

export const SMS_SKIP_REASON_LABELS: Record<string, string> = {
  OPTED_OUT: 'Opted out of promotional SMS',
  INACTIVE: 'Inactive customer',
  NO_PHONE: 'No phone number',
  INVALID_PHONE: 'Invalid phone number',
  DUPLICATE: 'Same number as another recipient',
  DO_NOT_MESSAGE: 'On the do-not-message list'
}

export function skipReasonLabel(channel: MessageChannel, reason: string): string {
  const labels = channel === 'email' ? EMAIL_SKIP_REASON_LABELS : SMS_SKIP_REASON_LABELS
  return labels[reason] || reason
}

/** `{ DRAFT: 3, ... }` as a stable, displayable list (skips zero counts). */
export function countedEntries(counts: Record<string, number> | undefined | null): Array<{ key: string; count: number }> {
  return Object.entries(counts ?? {})
    .filter(([, count]) => count > 0)
    .map(([key, count]) => ({ key, count }))
}
