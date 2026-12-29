<script setup lang="ts">
import type { CustomerVerificationFlags, PhoneVerificationRecord } from '@/api/types'

/**
 * Verification tab of the customer 360 (issue #147): the email/phone
 * verification flags plus the read-only phone-verification code history
 * (`GET /api/v1/phone-verifications/?user=`).
 */

defineProps<{
  verification: CustomerVerificationFlags | null
  phoneHistory: PhoneVerificationRecord[]
  verificationLoading: boolean
  phoneHistoryLoading: boolean
  verificationError: string | null
  phoneHistoryError: string | null
}>()

function statusTone(status: string): string {
  switch (status.toUpperCase()) {
    case 'VERIFIED':
      return 'bg-green-100 text-green-800'
    case 'LOCKED':
      return 'bg-red-100 text-red-800'
    case 'EXPIRED':
      return 'bg-gray-100 text-gray-700'
    default:
      return 'bg-yellow-100 text-yellow-800'
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h3 class="text-lg font-semibold text-gray-900 mb-3">Verification Flags</h3>
      <div v-if="verificationLoading" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
        Loading verification...
      </div>
      <div v-else-if="verificationError" class="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center text-red-500">
        {{ verificationError }}
      </div>
      <div v-else-if="!verification" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
        No verification data.
      </div>
      <div v-else class="grid grid-cols-2 gap-4">
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 flex items-center justify-between">
          <span class="text-gray-600">Email</span>
          <span
            class="px-2 py-1 text-xs font-medium rounded"
            :class="verification.email_verified ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'"
          >
            {{ verification.email_verified ? 'Verified' : 'Unverified' }}
          </span>
        </div>
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 flex items-center justify-between">
          <span class="text-gray-600">Phone</span>
          <span
            class="px-2 py-1 text-xs font-medium rounded"
            :class="verification.phone_verified ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'"
          >
            {{ verification.phone_verified ? 'Verified' : 'Unverified' }}
          </span>
        </div>
      </div>
    </div>

    <div>
      <h3 class="text-lg font-semibold text-gray-900 mb-3">Phone Verification History</h3>
      <div v-if="phoneHistoryLoading" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
        Loading history...
      </div>
      <div v-else-if="phoneHistoryError" class="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center text-red-500">
        {{ phoneHistoryError }}
      </div>
      <div v-else-if="phoneHistory.length === 0" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
        No verification codes were sent yet.
      </div>
      <div v-else class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <table class="w-full">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Phone</th>
              <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th class="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Attempts</th>
              <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Sent</th>
              <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Expires</th>
              <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Verified</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            <tr v-for="record in phoneHistory" :key="record.id">
              <td class="px-4 py-3 text-sm text-gray-900">{{ record.phone }}</td>
              <td class="px-4 py-3">
                <span :class="[statusTone(record.status), 'px-2 py-1 text-xs font-medium rounded']">
                  {{ record.status }}
                </span>
              </td>
              <td class="px-4 py-3 text-sm text-gray-700 text-center">{{ record.attempts }}</td>
              <td class="px-4 py-3 text-sm text-gray-500">{{ new Date(record.created_at).toLocaleString() }}</td>
              <td class="px-4 py-3 text-sm text-gray-500">{{ new Date(record.expires_at).toLocaleString() }}</td>
              <td class="px-4 py-3 text-sm text-gray-500">
                {{ record.verified_at ? new Date(record.verified_at).toLocaleString() : '-' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
