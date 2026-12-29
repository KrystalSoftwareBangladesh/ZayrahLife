import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { checkoutApi } from '@/api/checkout'
import { shippingApi } from '@/api/shipping'
import { useAddressStore } from '@/stores/addresses'
import { useCartStore } from '@/stores/cart'
import type {
  ApiError,
  CheckoutConfirmPayload,
  CheckoutValidateResponse,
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
 * Preferred default delivery address. The customer-addresses API has no
 * default flag (its documented payload has none and an anonymous OPTIONS
 * probe of `/api/v1/customer-addresses/` is refused), so the preference is a
 * client-side one kept in `localStorage` and replayed on `/checkout` visits.
 */
export const CHECKOUT_DEFAULT_ADDRESS_KEY = 'zayrah-life.checkout.defaultShippingAddressId'

function readDefaultAddressId(): number | null {
  try {
    const raw = localStorage.getItem(CHECKOUT_DEFAULT_ADDRESS_KEY)
    const parsed = raw ? Number(raw) : NaN
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function persistDefaultAddressId(id: number | null): void {
  try {
    if (id == null) localStorage.removeItem(CHECKOUT_DEFAULT_ADDRESS_KEY)
    else localStorage.setItem(CHECKOUT_DEFAULT_ADDRESS_KEY, String(id))
  } catch {
    // Storage unavailable: the preference stays session-only.
  }
}

/**
 * Checkout flow state: pick a saved shipping address (or create one, with a
 * persisted default), pick a delivery method for its zone, pick a billing
 * address (default: same as delivery), review the backend pricing from
 * validate, and place the order with confirm (with optional order notes).
 */
export const useCheckoutStore = defineStore('checkout', () => {
  const addressStore = useAddressStore()
  const shippingOptions = ref<ShippingOptionItem[]>([])

  // Address state lives in the shared address store (used by the profile too).
  const addresses = computed(() => addressStore.shippingAddresses)
  const billingAddresses = computed(() => addressStore.billingAddresses)
  const availableZones = computed(() => addressStore.zones)

  const selectedAddressId = ref<number | null>(null)
  const selectedBillingAddressId = ref<number | null>(null)
  const selectedShippingMethodId = ref<number | null>(null)
  const validation = ref<CheckoutValidateResponse | null>(null)

  /** Optional delivery instructions sent along with the order. */
  const orderNotes = ref('')

  /**
   * The persisted default delivery address (see {@link DEFAULT_ADDRESS_KEY});
   * it preselects the delivery picker on `/checkout`.
   */
  const defaultAddressId = ref<number | null>(readDefaultAddressId())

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

  /** Marks a saved shipping address as the default delivery address. */
  function setDefaultAddress(addressId: number | null): void {
    defaultAddressId.value = addressId
    persistDefaultAddressId(addressId)
  }

  /** Loads addresses, delivery areas and the options of the default address. */
  async function init(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      await addressStore.fetchAddresses()
      await addressStore.fetchZones()
      if (selectedAddressId.value == null && addresses.value.length > 0) {
        // The saved default wins; the first address is the fallback.
        const preferred = addresses.value.find(address => address.id === defaultAddressId.value)
        selectedAddressId.value = (preferred ?? addresses.value[0]).id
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
      const result = await addressStore.addAddress(payload)
      if (!result.success || !result.address) {
        error.value = result.error || 'Failed to save the address'
        return { success: false, error: error.value }
      }

      if (payload.address_type === 'BILLING') {
        selectedBillingAddressId.value = result.address.id
      } else {
        selectedAddressId.value = result.address.id
        // The first delivery address a customer saves becomes their default.
        if (defaultAddressId.value == null) setDefaultAddress(result.address.id)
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
    const notes = orderNotes.value.trim()
    if (notes) payload.notes = notes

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
    orderNotes.value = ''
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
    orderNotes,
    defaultAddressId,
    loading,
    placing,
    error,
    idempotencyKey,
    init,
    addAddress,
    selectAddress,
    selectBillingAddress,
    selectShippingMethod,
    setDefaultAddress,
    validate,
    placeOrder,
    reset
  }
})
