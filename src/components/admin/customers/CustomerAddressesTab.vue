<script setup lang="ts">
import type { CustomerAddress } from '@/api/types'

/** Saved-addresses tab of the customer 360 (issue #147). */

defineProps<{
  addresses: CustomerAddress[]
  loading: boolean
  error: string | null
}>()

function formatAddressLine(address: CustomerAddress): string {
  return [address.address_1, address.address_2, address.city, address.state, address.postcode, address.country]
    .filter(Boolean)
    .join(', ')
}
</script>

<template>
  <div>
    <div v-if="loading" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      Loading addresses...
    </div>
    <div v-else-if="error" class="bg-white rounded-lg shadow-sm border border-red-200 p-8 text-center text-red-500">
      {{ error }}
    </div>
    <div v-else-if="addresses.length === 0" class="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
      No saved addresses.
    </div>
    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div
        v-for="address in addresses"
        :key="address.id"
        class="bg-white rounded-lg shadow-sm border border-gray-200 p-4"
      >
        <div class="flex items-center justify-between mb-2">
          <span class="px-2 py-0.5 text-xs font-medium rounded bg-gray-100 text-gray-700 uppercase">
            {{ address.address_type }}
          </span>
          <span v-if="address.shipping_zone_name" class="text-xs text-gray-500">
            {{ address.shipping_zone_name }}
          </span>
        </div>
        <p class="font-medium text-gray-900">
          {{ [address.first_name, address.last_name].filter(Boolean).join(' ') || '-' }}
        </p>
        <p class="text-sm text-gray-600">{{ formatAddressLine(address) || '-' }}</p>
        <p v-if="address.phone" class="text-sm text-gray-500 mt-1">{{ address.phone }}</p>
      </div>
    </div>
  </div>
</template>
