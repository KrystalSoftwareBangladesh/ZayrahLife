<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useCheckoutStore } from '@/stores/checkout'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import OrderSummary from '@/components/cart/OrderSummary.vue'

const router = useRouter()
const cartStore = useCartStore()
const checkoutStore = useCheckoutStore()

const showAddressForm = ref(false)
const addressErrors = ref({})
const checkoutError = ref('')

const addressForm = ref({
  firstName: '',
  lastName: '',
  phone: '',
  address1: '',
  address2: '',
  city: '',
  state: '',
  postcode: '',
  country: 'Bangladesh',
  shippingZone: null
})

const isEmpty = computed(() => cartStore.items.length === 0)

const pricing = computed(() => checkoutStore.pricing)

const summaryValues = computed(() => {
  if (pricing.value) {
    return {
      subtotal: Number(pricing.value.subtotal) || 0,
      shipping: Number(pricing.value.shipping_charge) || 0,
      tax: Number(pricing.value.tax_total) || 0,
      discount: Number(pricing.value.discount_total) || 0,
      total: Number(pricing.value.grand_total) || 0
    }
  }
  return {
    subtotal: cartStore.subtotal,
    shipping: cartStore.shipping,
    tax: cartStore.tax,
    discount: 0,
    total: cartStore.total
  }
})

const formatAddressLine = (address) => {
  return [address.address_1, address.city, address.state, address.postcode]
    .filter(Boolean)
    .join(', ')
}

onMounted(() => {
  void checkoutStore.init()
})

// Keep the backend pricing in step with the chosen address and delivery method.
watch(
  () => [checkoutStore.selectedAddressId, checkoutStore.selectedShippingMethodId],
  ([addressId, methodId]) => {
    checkoutError.value = ''
    if (addressId != null && methodId != null) {
      void checkoutStore.validate()
    }
  }
)

const validateAddressForm = () => {
  addressErrors.value = {}
  const form = addressForm.value

  if (!form.firstName.trim()) addressErrors.value.firstName = 'Required'
  if (!form.lastName.trim()) addressErrors.value.lastName = 'Required'
  if (!form.phone.trim()) addressErrors.value.phone = 'Required'
  if (!form.address1.trim()) addressErrors.value.address1 = 'Required'
  if (!form.city.trim()) addressErrors.value.city = 'Required'
  if (!form.state.trim()) addressErrors.value.state = 'Required'
  if (!form.postcode.trim()) addressErrors.value.postcode = 'Required'
  if (!form.shippingZone) addressErrors.value.shippingZone = 'Required'

  return Object.keys(addressErrors.value).length === 0
}

const saveAddress = async () => {
  if (!validateAddressForm()) return

  checkoutError.value = ''
  const form = addressForm.value
  const result = await checkoutStore.addAddress({
    address_type: 'SHIPPING',
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    phone: form.phone.trim(),
    address_1: form.address1.trim(),
    address_2: form.address2.trim() || undefined,
    city: form.city.trim(),
    state: form.state.trim(),
    postcode: form.postcode.trim(),
    country: form.country.trim(),
    shipping_zone: form.shippingZone
  })

  if (result.success) {
    showAddressForm.value = false
    addressForm.value = {
      firstName: '',
      lastName: '',
      phone: '',
      address1: '',
      address2: '',
      city: '',
      state: '',
      postcode: '',
      country: 'Bangladesh',
      shippingZone: null
    }
  } else {
    checkoutError.value = result.error || 'Failed to save the address'
  }
}

const placeOrder = async () => {
  checkoutError.value = ''

  if (checkoutStore.selectedAddressId == null || checkoutStore.selectedShippingMethodId == null) {
    checkoutError.value = 'Please choose a delivery address and a delivery method.'
    return
  }

  // Re-validate right before confirming so the review matches what is submitted.
  const validation = await checkoutStore.validate()
  if (validation && !validation.is_valid) {
    checkoutError.value = validation.errors.join(' ') || 'The checkout could not be validated.'
    return
  }

  const result = await checkoutStore.placeOrder()
  if (result.success && result.order) {
    router.push({ name: 'order-detail', params: { id: String(result.order.id) } })
  } else {
    checkoutError.value = result.error || 'Failed to place the order'
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <h1 class="text-3xl font-bold text-gray-900 mb-8">Checkout</h1>

    <div v-if="!isEmpty" class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div class="lg:col-span-2 space-y-8">
        <div class="bg-white rounded-xl shadow-sm p-6">
          <div class="flex items-center justify-between mb-6">
            <h2 class="text-xl font-semibold text-gray-900">Delivery Address</h2>
            <BaseButton variant="outline" size="sm" @click="showAddressForm = !showAddressForm">
              {{ showAddressForm ? 'Cancel' : 'Add New Address' }}
            </BaseButton>
          </div>

          <div v-if="checkoutStore.addresses.length > 0" class="space-y-3 mb-4">
            <label
              v-for="address in checkoutStore.addresses"
              :key="address.id"
              class="flex items-start gap-3 p-4 border rounded-lg cursor-pointer"
              :class="checkoutStore.selectedAddressId === address.id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'"
            >
              <input
                type="radio"
                name="shipping-address"
                class="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500"
                :checked="checkoutStore.selectedAddressId === address.id"
                @change="checkoutStore.selectAddress(address.id)"
              />
              <span>
                <span class="block font-medium text-gray-900">
                  {{ address.first_name }} {{ address.last_name }}
                  <span v-if="address.shipping_zone_name" class="ml-2 text-xs text-gray-500">{{ address.shipping_zone_name }}</span>
                </span>
                <span class="block text-sm text-gray-600">{{ formatAddressLine(address) }}</span>
                <span v-if="address.phone" class="block text-sm text-gray-500">{{ address.phone }}</span>
              </span>
            </label>
          </div>
          <p v-else-if="!showAddressForm" class="text-gray-500 mb-4">
            No saved addresses yet. Add one to continue.
          </p>

          <form v-if="showAddressForm" class="grid grid-cols-1 md:grid-cols-2 gap-4 border-t pt-4" @submit.prevent="saveAddress">
            <BaseInput v-model="addressForm.firstName" label="First Name" required :error="addressErrors.firstName" />
            <BaseInput v-model="addressForm.lastName" label="Last Name" required :error="addressErrors.lastName" />
            <BaseInput v-model="addressForm.phone" label="Phone" type="tel" required :error="addressErrors.phone" />
            <BaseInput v-model="addressForm.postcode" label="Postcode" required :error="addressErrors.postcode" />
            <div class="md:col-span-2">
              <BaseInput v-model="addressForm.address1" label="Address Line 1" required :error="addressErrors.address1" />
            </div>
            <div class="md:col-span-2">
              <BaseInput v-model="addressForm.address2" label="Address Line 2 (optional)" />
            </div>
            <BaseInput v-model="addressForm.city" label="City" required :error="addressErrors.city" />
            <BaseInput v-model="addressForm.state" label="State / Division" required :error="addressErrors.state" />
            <BaseInput v-model="addressForm.country" label="Country" required />
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Delivery Area</label>
              <select
                v-model="addressForm.shippingZone"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                :class="addressErrors.shippingZone ? 'border-red-400' : ''"
              >
                <option :value="null" disabled>Select an area</option>
                <option v-for="zone in checkoutStore.availableZones" :key="zone.id" :value="zone.id">
                  {{ zone.name }}
                </option>
              </select>
              <p v-if="addressErrors.shippingZone" class="mt-1 text-sm text-red-600">{{ addressErrors.shippingZone }}</p>
            </div>
            <div class="md:col-span-2">
              <BaseButton type="submit" :loading="checkoutStore.loading">Save Address</BaseButton>
            </div>
          </form>
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-6">Delivery Method</h2>
          <div v-if="checkoutStore.shippingOptions.length > 0" class="space-y-3">
            <label
              v-for="option in checkoutStore.shippingOptions"
              :key="option.shipping_method_id"
              class="flex items-center justify-between gap-3 p-4 border rounded-lg cursor-pointer"
              :class="checkoutStore.selectedShippingMethodId === option.shipping_method_id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'"
            >
              <span class="flex items-center gap-3">
                <input
                  type="radio"
                  name="shipping-method"
                  class="h-4 w-4 text-primary-600 focus:ring-primary-500"
                  :checked="checkoutStore.selectedShippingMethodId === option.shipping_method_id"
                  @change="checkoutStore.selectShippingMethod(option.shipping_method_id)"
                />
                <span>
                  <span class="block font-medium text-gray-900">{{ option.shipping_method_name }}</span>
                  <span v-if="option.is_free_shipping" class="block text-sm text-green-600">Free shipping</span>
                </span>
              </span>
              <span class="font-medium text-gray-900">
                {{ Number(option.shipping_charge) === 0 ? 'FREE' : `৳${Number(option.shipping_charge).toFixed(2)}` }}
              </span>
            </label>
          </div>
          <p v-else class="text-gray-500">
            {{ checkoutStore.selectedAddressId == null ? 'Choose a delivery address to see the available methods.' : 'No delivery methods available for this address.' }}
          </p>
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-6">Billing Address</h2>
          <label class="flex items-center gap-2 mb-4">
            <input
              type="checkbox"
              class="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              :checked="checkoutStore.selectedBillingAddressId == null"
              @change="checkoutStore.selectBillingAddress($event.target.checked ? null : (checkoutStore.billingAddresses[0]?.id ?? null))"
            />
            <span class="text-gray-700">Same as delivery address</span>
          </label>
          <div v-if="checkoutStore.selectedBillingAddressId != null" class="space-y-2">
            <label
              v-for="address in checkoutStore.billingAddresses"
              :key="address.id"
              class="flex items-start gap-3 p-4 border rounded-lg cursor-pointer"
              :class="checkoutStore.selectedBillingAddressId === address.id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'"
            >
              <input
                type="radio"
                name="billing-address"
                class="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500"
                :checked="checkoutStore.selectedBillingAddressId === address.id"
                @change="checkoutStore.selectBillingAddress(address.id)"
              />
              <span>
                <span class="block font-medium text-gray-900">{{ address.first_name }} {{ address.last_name }}</span>
                <span class="block text-sm text-gray-600">{{ formatAddressLine(address) }}</span>
              </span>
            </label>
            <p v-if="checkoutStore.billingAddresses.length === 0" class="text-sm text-gray-500">
              No saved billing addresses. The delivery address will be used.
            </p>
          </div>
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-2">Payment Method</h2>
          <p class="font-medium text-gray-900">Cash on Delivery</p>
          <p class="text-gray-500">Pay with cash when your order is delivered.</p>
        </div>
      </div>

      <div class="lg:col-span-1">
        <OrderSummary
          :subtotal="summaryValues.subtotal"
          :shipping="summaryValues.shipping"
          :tax="summaryValues.tax"
          :discount="summaryValues.discount"
          :total="summaryValues.total"
          :free-shipping-threshold="pricing ? null : 100"
        >
          <p v-if="checkoutError" class="mt-4 text-sm text-red-600">{{ checkoutError }}</p>
          <BaseButton
            full-width
            size="lg"
            class="mt-4"
            :loading="checkoutStore.placing"
            :disabled="checkoutStore.selectedShippingMethodId == null"
            @click="placeOrder"
          >
            Place Order
          </BaseButton>
          <p class="mt-3 text-xs text-gray-500">
            By placing the order you agree to pay on delivery.
          </p>
        </OrderSummary>
      </div>
    </div>

    <div v-else class="text-center py-16 bg-white rounded-xl shadow-sm">
      <h2 class="text-xl font-semibold text-gray-900 mb-2">Your cart is empty</h2>
      <p class="text-gray-500 mb-6">Add some products before checking out.</p>
      <BaseButton @click="router.push({ name: 'products' })">Browse Products</BaseButton>
    </div>
  </div>
</template>
