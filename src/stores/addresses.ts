import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { customerAddressesApi } from '@/api/customerAddresses'
import { shippingApi } from '@/api/shipping'
import type {
  ApiError,
  AvailableShippingZone,
  CustomerAddress,
  CustomerAddressCreateRequest,
  CustomerAddressUpdateRequest
} from '@/api/types'

function formatError(err: unknown, fallback: string): string {
  const apiError = err as ApiError
  return apiError?.message || fallback
}

/**
 * Saved customer addresses (shipping and billing) and the delivery areas a new
 * address can pick from. Shared by the checkout flow and the profile page.
 */
export const useAddressStore = defineStore('addresses', () => {
  const addresses = ref<CustomerAddress[]>([])
  const zones = ref<AvailableShippingZone[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const shippingAddresses = computed(() =>
    addresses.value.filter(address => address.address_type !== 'BILLING')
  )

  const billingAddresses = computed(() =>
    addresses.value.filter(address => address.address_type === 'BILLING')
  )

  async function fetchAddresses(force = false): Promise<void> {
    if (!force && addresses.value.length > 0) return

    loading.value = true
    error.value = null
    try {
      addresses.value = await customerAddressesApi.list()
    } catch (err) {
      error.value = formatError(err, 'Failed to load your addresses')
    } finally {
      loading.value = false
    }
  }

  /** Loads the delivery areas once (the form degrades gracefully without them). */
  async function fetchZones(force = false): Promise<void> {
    if (!force && zones.value.length > 0) return

    try {
      zones.value = await shippingApi.getAvailableZones()
    } catch {
      zones.value = []
    }
  }

  async function addAddress(
    payload: CustomerAddressCreateRequest
  ): Promise<{ success: boolean; address?: CustomerAddress; error?: string }> {
    loading.value = true
    error.value = null
    try {
      const created = await customerAddressesApi.create(payload)
      addresses.value.push(created)
      return { success: true, address: created }
    } catch (err) {
      const message = formatError(err, 'Failed to save the address')
      error.value = message
      return { success: false, error: message }
    } finally {
      loading.value = false
    }
  }

  async function updateAddress(
    id: number,
    payload: CustomerAddressUpdateRequest
  ): Promise<{ success: boolean; address?: CustomerAddress; error?: string }> {
    loading.value = true
    error.value = null
    try {
      const updated = await customerAddressesApi.update(id, payload)
      const idx = addresses.value.findIndex(address => address.id === id)
      if (idx >= 0) {
        addresses.value[idx] = updated
      } else {
        addresses.value.push(updated)
      }
      return { success: true, address: updated }
    } catch (err) {
      const message = formatError(err, 'Failed to update the address')
      error.value = message
      return { success: false, error: message }
    } finally {
      loading.value = false
    }
  }

  return {
    addresses,
    zones,
    loading,
    error,
    shippingAddresses,
    billingAddresses,
    fetchAddresses,
    fetchZones,
    addAddress,
    updateAddress
  }
})
