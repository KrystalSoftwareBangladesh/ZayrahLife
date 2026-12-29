<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useCheckoutStore } from '@/stores/checkout'
import { formatMoney } from '@/utils/format'
import AddressForm from '@/components/account/AddressForm.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import OrderSummary from '@/components/cart/OrderSummary.vue'
import CheckoutSteps from '@/components/cart/CheckoutSteps.vue'
import CartPersistenceNote from '@/components/cart/CartPersistenceNote.vue'
import StickyOrderBar from '@/components/cart/StickyOrderBar.vue'

const router = useRouter()
const cartStore = useCartStore()
const checkoutStore = useCheckoutStore()

const showAddressForm = ref(false)
const showBillingForm = ref(false)
const checkoutError = ref('')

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

const saveAddress = async (payload) => {
  checkoutError.value = ''
  const result = await checkoutStore.addAddress(payload)

  if (result.success) {
    if (payload.address_type === 'BILLING') {
      showBillingForm.value = false
    } else {
      showAddressForm.value = false
    }
  } else {
    checkoutError.value = result.error || 'Failed to save the address'
  }
}

// The default is a client-side preference (the API has no default flag): it
// preselects the delivery address and survives reloads via localStorage.
const makeDefault = (addressId) => {
  checkoutStore.setDefaultAddress(addressId)
  void checkoutStore.selectAddress(addressId)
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
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 lg:pb-8">
    <h1 class="text-3xl font-bold text-gray-900 mb-4">Checkout</h1>

    <div v-if="!isEmpty" class="mb-8 space-y-3">
      <CheckoutSteps :current="1" />
      <CartPersistenceNote />
    </div>

    <div v-if="!isEmpty" class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div class="lg:col-span-2 space-y-8">
        <div class="bg-white rounded-xl shadow-sm p-6">
          <div class="flex items-center justify-between mb-6">
            <h2 class="text-xl font-semibold text-gray-900">Delivery Address</h2>
            <BaseButton variant="outline" size="sm" @click="showAddressForm = !showAddressForm">
              {{ showAddressForm ? 'Cancel' : 'Add New Address' }}
            </BaseButton>
          </div>

          <fieldset v-if="checkoutStore.addresses.length > 0" class="space-y-3 mb-4 border-0 p-0 m-0">
            <legend class="sr-only">Delivery address</legend>
            <div
              v-for="address in checkoutStore.addresses"
              :key="address.id"
              class="flex items-start gap-3 p-4 border rounded-lg"
              :class="checkoutStore.selectedAddressId === address.id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'"
            >
              <label class="flex items-start gap-3 flex-1 cursor-pointer">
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
              <span
                v-if="checkoutStore.defaultAddressId === address.id"
                class="flex-shrink-0 text-xs font-medium text-primary-700 bg-primary-100 px-2 py-0.5 rounded-full"
              >
                Default
              </span>
              <button
                v-else
                type="button"
                class="flex-shrink-0 text-xs font-medium text-primary-600 hover:text-primary-700"
                @click="makeDefault(address.id)"
              >
                Make default
              </button>
            </div>
          </fieldset>
          <p v-else-if="!showAddressForm" class="text-gray-500 mb-4">
            No saved addresses yet. Add one to continue.
          </p>

          <AddressForm
            v-if="showAddressForm"
            class="border-t pt-4"
            address-type="SHIPPING"
            :saving="checkoutStore.loading"
            :error="''"
            @submit="saveAddress"
            @cancel="showAddressForm = false"
          />
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-6">Delivery Method</h2>
          <fieldset v-if="checkoutStore.shippingOptions.length > 0" class="space-y-3 border-0 p-0 m-0">
            <legend class="sr-only">Delivery method</legend>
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
                  <span v-if="option.is_free_shipping" class="block text-sm text-green-700">Free shipping</span>
                </span>
              </span>
              <span class="font-medium text-gray-900">
                {{ Number(option.shipping_charge) === 0 ? 'FREE' : formatMoney(option.shipping_charge) }}
              </span>
            </label>
          </fieldset>
          <p v-else class="text-gray-500">
            {{ checkoutStore.selectedAddressId == null ? 'Choose a delivery address to see the available methods.' : 'No delivery methods available for this address.' }}
          </p>
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <div class="flex items-center justify-between mb-6">
            <h2 class="text-xl font-semibold text-gray-900">Billing Address</h2>
            <BaseButton variant="outline" size="sm" @click="showBillingForm = !showBillingForm">
              {{ showBillingForm ? 'Cancel' : 'Add Billing Address' }}
            </BaseButton>
          </div>

          <fieldset class="space-y-3 border-0 p-0 m-0">
            <legend class="sr-only">Billing address</legend>
            <label
              class="flex items-start gap-3 p-4 border rounded-lg cursor-pointer"
              :class="checkoutStore.selectedBillingAddressId == null ? 'border-primary-500 bg-primary-50' : 'border-gray-200'"
            >
              <input
                type="radio"
                name="billing-address"
                class="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500"
                :checked="checkoutStore.selectedBillingAddressId == null"
                @change="checkoutStore.selectBillingAddress(null)"
              />
              <span>
                <span class="block font-medium text-gray-900">Same as delivery address</span>
                <span class="block text-sm text-gray-600">Use the delivery address for billing.</span>
              </span>
            </label>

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

            <p v-if="checkoutStore.billingAddresses.length === 0 && !showBillingForm" class="text-sm text-gray-500">
              No saved billing addresses. The delivery address will be used.
            </p>
          </fieldset>

          <AddressForm
            v-if="showBillingForm"
            class="border-t pt-4 mt-4"
            address-type="BILLING"
            :saving="checkoutStore.loading"
            :error="''"
            @submit="saveAddress"
            @cancel="showBillingForm = false"
          />
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-2">Payment Method</h2>
          <p class="font-medium text-gray-900">Cash on Delivery</p>
          <p class="text-gray-500">Pay with cash when your order is delivered.</p>
        </div>

        <div class="bg-white rounded-xl shadow-sm p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-2">Order Notes</h2>
          <p class="text-gray-500 mb-4">
            Anything the delivery team should know? (optional)
          </p>
          <textarea
            v-model="checkoutStore.orderNotes"
            rows="3"
            maxlength="1000"
            aria-label="Order notes (optional)"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="Delivery instructions, preferred time, gate code…"
          ></textarea>
        </div>
      </div>

      <div class="lg:col-span-1 self-start lg:sticky lg:top-8">
        <OrderSummary
          :subtotal="summaryValues.subtotal"
          :shipping="summaryValues.shipping"
          :tax="summaryValues.tax"
          :discount="summaryValues.discount"
          :total="summaryValues.total"
          :free-shipping-threshold="pricing ? null : 100"
        >
          <div
            v-if="checkoutError"
            role="alert"
            class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3"
          >
            <p class="text-sm font-medium text-red-700">Please review before placing your order</p>
            <p class="mt-1 text-sm text-red-600">{{ checkoutError }}</p>
          </div>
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

    <StickyOrderBar
      v-if="!isEmpty"
      action-label="Place Order"
      :total-label="formatMoney(summaryValues.total)"
      :disabled="checkoutStore.selectedShippingMethodId == null"
      :loading="checkoutStore.placing"
      @action="placeOrder"
    />

    <div v-else class="text-center py-16 bg-white rounded-xl shadow-sm">
      <h2 class="text-xl font-semibold text-gray-900 mb-2">Your cart is empty</h2>
      <p class="text-gray-500 mb-6">Add some products before checking out.</p>
      <BaseButton @click="router.push({ name: 'products' })">Browse Products</BaseButton>
    </div>
  </div>
</template>
