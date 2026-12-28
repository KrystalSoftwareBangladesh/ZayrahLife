import http from './http'
import type {
  CheckoutConfirmPayload,
  CheckoutValidatePayload,
  CheckoutValidateResponse,
  OrderDetailResponse
} from './types'

export const checkoutApi = {
  /** Prices the active server cart for an address and shipping method. Creates nothing. */
  async validate(data: CheckoutValidatePayload): Promise<CheckoutValidateResponse> {
    const response = await http.post<CheckoutValidateResponse>('/api/v1/checkout/validate/', data)
    return {
      is_valid: !!response?.is_valid,
      cart: response?.cart ?? null,
      pricing: response?.pricing ?? null,
      shipping: response?.shipping ?? null,
      errors: Array.isArray(response?.errors) ? response.errors : []
    }
  },

  /**
   * Places the order (Cash on Delivery) from the active server cart.
   * The same `idempotency_key` must be reused on retries of one attempt.
   */
  async confirm(data: CheckoutConfirmPayload): Promise<OrderDetailResponse> {
    return http.post<OrderDetailResponse>('/api/v1/checkout/confirm/', data, {
      headers: { 'Idempotency-Key': data.idempotency_key }
    })
  }
}

export default checkoutApi
