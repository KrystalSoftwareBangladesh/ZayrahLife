import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { checkoutApi } from '@/api/checkout'
import { customerAddressesApi } from '@/api/customerAddresses'
import { shippingApi } from '@/api/shipping'
import { useCartStore } from '@/stores/cart'
import type {
  ApiError,
  AvailableShippingZone,
  CheckoutConfirmPayload,
  CheckoutValidateResponse,
  CustomerAddress,
  CustomerAddressCreateRequest,
  OrderDetailResponse,
  ShippingOptionItem
} from '@/api/types'

function generateIdempotencyKey(): string {
  const webCrypto = globalThis.crypto
  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    return webCrypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function formatError(err: unknown, fallback: string): string {
  const apiError = err as ApiError
  const data = apiError?.data as { errors?: Record<string, unknown> } | undefined
  const source = data?.errors
  if (source && typeof source === 'object') {
    for (const value of Object.values(source)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
      if (typeof value === 'string' && value.trim()) return value
    }
  }
  return apiError?.message || fallback
}

/**
 * Checkout flow state: pick a saved shipping address (or create one), pick a
 * delivery method for its zone, review the backend pricing from validate, and
 * place the order with confirm.
 */
export const useCheckoutStore = defineStore('checkout', () => {
  const addresses = ref<CustomerAddress[]>([])
  const billingAddresses = ref<CustomerAddress[]>([])
  const availableZones = ref<AvailableShippingZone[]>([])
  const shippingOptions = ref<ShippingOptionItem[]>([])

  const selectedAddressId = ref<number | null>(null)
  const selectedBillingAddressId = ref<number | null>(null)
  const selectedShippingMethodId = ref<number | null>(null)
  const validation = ref<CheckoutValidateResponse | null>(null)

  const loading = ref(false)
  const placing = ref(false)
  const error = ref<string | null>(null)

  /**
   * One key per checkout attempt. It is kept across retries (so a double click
   * or a timeout retry cannot create a second order) and cleared after success.
   */
  const idempotencyKey = ref<string | null>(null)

  const selectedAddress = computed(() =>
    addresses.value.find(address => address.id === selectedAddressId.value) || null
  )

  const selectedShippingOption = computed(() =>
    shippingOptions.value.find(option => option.shipping_method_id === selectedShippingMethodId.value) || null
  )

  /** Backend pricing from the last validate call; null until validated. */
  const pricing = computed(() => validation.value?.pricing ?? null)

  async function loadAddresses(): Promise<void> {
    const all = await customerAddressesApi.list()
    addresses.value = all.filter(address => address.address_type !== 'BILLING')
    billingAddresses.value = all.filter(address => address.address_type === 'BILLING')
  }

  async function loadAvailableZones(): Promise<void> {
    availableZones.value = await shippingApi.getAvailableZones()
  }

  async function loadShippingOptions(): Promise<void> {
    shippingOptions.value = []
    selectedShippingMethodId.value = null
    validation.value = null

    if (selectedAddressId.value == null) return

    const response = await shippingApi.getOptions(selectedAddressId.value)
    shippingOptions.value = Array.isArray(response?.options) ? response.options : []
    const first = shippingOptions.value[0]
    if (first) selectedShippingMethodId.value = first.shipping_method_id
  }

  /** Loads addresses, delivery areas and the options of the default address. */
  async function init(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      await loadAddresses()
      await loadAvailableZones()
      if (selectedAddressId.value == null && addresses.value.length > 0) {
        selectedAddressId.value = addresses.value[0].id
      }
      await loadShippingOptions()
    } catch (err) {
      error.value = formatError(err, 'Failed to load checkout data')
    } finally {
      loading.value = false
    }
  }

  async function addAddress(payload: CustomerAddressCreateRequest): Promise<{ success: boolean; error?: string }> {
    loading.value = true
    error.value = null
    try {
      const created = await customerAddressesApi.create(payload)
      if (payload.address_type === 'BILLING') {
        billingAddresses.value.push(created)
        selectedBillingAddressId.value = created.id
      } else {
        addresses.value.push(created)
        selectedAddressId.value = created.id
        await loadShippingOptions()
      }
      return { success: true }
    } catch (err) {
      const message = formatError(err, 'Failed to save the address')
      error.value = message
      return { success: false, error: message }
    } finally {
      loading.value = false
    }
  }

  async function selectAddress(addressId: number): Promise<void> {
    if (selectedAddressId.value === addressId) return
    selectedAddressId.value = addressId
    try {
      await loadShippingOptions()
    } catch (err) {
      error.value = formatError(err, 'Failed to load delivery options')
    }
  }

  function selectBillingAddress(addressId: number | null): void {
    selectedBillingAddressId.value = addressId
  }

  function selectShippingMethod(methodId: number): void {
    selectedShippingMethodId.value = methodId
    validation.value = null
  }

  /** Prices the server cart for the current address + delivery method. */
  async function validate(): Promise<CheckoutValidateResponse | null> {
    if (selectedAddressId.value == null || selectedShippingMethodId.value == null) {
      error.value = 'Please choose a delivery address and a delivery method.'
      return null
    }

    loading.value = true
    error.value = null
    try {
      const response = await checkoutApi.validate({
        shipping_address_id: selectedAddressId.value,
        shipping_method_id: selectedShippingMethodId.value,
        billing_address_id: selectedBillingAddressId.value
      })
      validation.value = response
      return response
    } catch (err) {
      error.value = formatError(err, 'Failed to validate the checkout')
      return null
    } finally {
      loading.value = false
    }
  }

  /**
   * Places the order. Reuses the same idempotency key across retries of one
   * attempt; a success clears the key and the cart.
   */
  async function placeOrder(): Promise<{ success: boolean; order?: OrderDetailResponse; error?: string }> {
    if (selectedAddressId.value == null || selectedShippingMethodId.value == null) {
      error.value = 'Please choose a delivery address and a delivery method.'
      return { success: false, error: error.value }
    }

    placing.value = true
    error.value = null

    if (!idempotencyKey.value) idempotencyKey.value = generateIdempotencyKey()

    const payload: CheckoutConfirmPayload = {
      shipping_address_id: selectedAddressId.value,
      shipping_method_id: selectedShippingMethodId.value,
      billing_address_id: selectedBillingAddressId.value,
      idempotency_key: idempotencyKey.value
    }

    try {
      const order = await checkoutApi.confirm(payload)
      idempotencyKey.value = null

      // The backend empties the server cart on confirm.
      useCartStore().clearLocal()
      reset()

      return { success: true, order }
    } catch (err) {
      const message = formatError(err, 'Failed to place the order')
      error.value = message
      return { success: false, error: message }
    } finally {
      placing.value = false
    }
  }

  function reset(): void {
    validation.value = null
    selectedShippingMethodId.value = null
    error.value = null
  }

  return {
    addresses,
    billingAddresses,
    availableZones,
    shippingOptions,
    selectedAddressId,
    selectedBillingAddressId,
    selectedShippingMethodId,
    validation,
    pricing,
    selectedAddress,
    selectedShippingOption,
    loading,
    placing,
    error,
    idempotencyKey,
    init,
    addAddress,
    selectAddress,
    selectBillingAddress,
    selectShippingMethod,
    validate,
    placeOrder,
    reset
  }
})
