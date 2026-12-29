import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ordersApi } from '@/api/orders'
import { cartApi } from '@/api/cart'
import type {
  CartItemResponse,
  OrderDetailResponse,
  OrderItemResponse,
  OrderStatus,
  OrderSummaryResponse
} from '@/api/types'
import { toBuyAgainLines, useOrderStore } from '@/stores/orders'
import type { OrderItem } from '@/stores/orders'
import { apiError, flushAll } from '../helpers'

vi.mock('@/api/orders', () => ({
  ordersApi: {
    list: vi.fn(),
    getById: vi.fn(),
    cancel: vi.fn(),
    downloadInvoice: vi.fn()
  }
}))

vi.mock('@/api/cart', () => ({
  cartApi: {
    list: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
    remove: vi.fn()
  }
}))

// The buy-again action reloads the cart store after the adds; keep the store
// itself out of this spec (it is covered in tests/stores/cart.spec.ts).
const { loadCartMock } = vi.hoisted(() => ({ loadCartMock: vi.fn() }))

vi.mock('@/stores/cart', () => ({
  useCartStore: () => ({ loadCart: loadCartMock })
}))

function summaryBase(overrides: Partial<OrderSummaryResponse> = {}): OrderSummaryResponse {
  return {
    id: 17,
    invoice_number: 'INV-2026-17',
    status: 'PENDING',
    payment_status: 'UNPAID',
    total_amount: '10.00',
    item_count: 1,
    created_at: '2026-02-01T09:30:00Z',
    sale_date: '2026-02-01',
    ...overrides
  }
}

function detailBase(overrides: Partial<OrderDetailResponse> = {}): OrderDetailResponse {
  return {
    id: 17,
    invoice_number: 'INV-2026-17',
    status: 'PENDING',
    payment_status: 'UNPAID',
    channel: 'WEBSITE',
    items: [],
    pricing: null,
    created_at: '2026-02-01T09:30:00Z',
    sale_date: '2026-02-01',
    ...overrides
  }
}

describe('order mapping', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('maps summary rows: status, payment status, counts and totals', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.list).mockResolvedValue([
      summaryBase({
        id: 17,
        status: 'OUT_OF_DELIVERY',
        payment_status: 'COLLECTED',
        total_amount: '1250.50',
        item_count: 3
      }),
      summaryBase({
        id: 18,
        invoice_number: null,
        created_at: '',
        sale_date: '2026-01-05'
      })
    ])

    await store.fetchOrders()

    expect(store.orders).toHaveLength(2)
    const [first, second] = store.orders
    expect(first).toMatchObject({
      id: '17',
      invoiceNumber: 'INV-2026-17',
      status: 'out_of_delivery',
      statusLabel: 'Out for Delivery',
      paymentStatus: 'collected',
      itemCount: 3,
      total: 1250.5,
      // Summary rows carry no items and no grouped pricing.
      items: [],
      subtotal: 0,
      shipping: 0,
      tax: 0,
      discount: 0
    })
    expect(first.date).toBe('2026-02-01T09:30:00Z')
    // created_at wins, with a sale_date fallback for rows that lack it.
    expect(second.date).toBe('2026-01-05')
    expect(second.invoiceNumber).toBeNull()
  })

  it('sorts the order list newest first', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.list).mockResolvedValue([
      summaryBase({ id: 1, created_at: '2026-01-01T00:00:00Z' }),
      summaryBase({ id: 2, created_at: '2026-03-01T00:00:00Z' }),
      summaryBase({ id: 3, created_at: '2026-02-01T00:00:00Z' })
    ])

    await store.fetchOrders()

    expect(store.sortedOrders.map(order => order.id)).toEqual(['2', '3', '1'])
    expect(store.getOrderById('3')?.id).toBe('3')
    expect(store.getOrderById('99')).toBeNull()
  })

  it('maps detail rows with grouped pricing and item display fields', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.getById).mockResolvedValue(detailBase({
      status: 'DELIVERED',
      payment_status: 'COLLECTED',
      status_label: 'Delivered',
      items: [
        {
          id: 1,
          product_variant: {
            id: 91,
            sku: 'SKU-RED-L',
            name: 'Red / L',
            product: { id: 55, name: 'Linen Shirt', slug: 'linen-shirt' }
          },
          product_name: 'Linen Shirt',
          product_slug: 'linen-shirt',
          product_image: 'https://cdn.example.com/linen.png',
          quantity: 2,
          unit_price: '49.50',
          original_unit_price: '60.00',
          campaign_name: 'Eid Sale',
          line_total: '99.00'
        },
        {
          id: 2,
          product_variant: null,
          product_name: 'Plain Tee',
          quantity: 3,
          unit_price: 10,
          line_total: 30
        },
        {
          id: 3,
          product_variant: { id: 93, sku: 'SKU-BLK', name: 'Black', product: 'Cap', product_slug: 'cap' },
          product_name: '',
          quantity: 1,
          unit_price: '5.00',
          line_total: '5.00'
        }
      ],
      // Grouped pricing must win over the flat legacy amounts below.
      pricing: {
        subtotal: '134.00',
        shipping_charge: '10.00',
        discount_total: '4.00',
        tax_total: '3.00',
        grand_total: '143.00'
      },
      subtotal_amount: '999.00',
      shipping_amount: '999.00',
      discount_amount: '999.00',
      tax_amount: '999.00',
      total_amount: '999.00',
      shipping_address: {
        first_name: 'Jane',
        last_name: 'Doe',
        company: '',
        address_1: '1 Test Road',
        address_2: 'Apt 2',
        city: 'Dhaka',
        state: 'Dhaka',
        postcode: '1205',
        country: 'BD',
        phone: '01711111111'
      },
      billing_address: {
        first_name: '',
        last_name: '',
        company: '',
        address_1: '',
        address_2: '',
        city: '',
        state: '',
        postcode: '',
        country: '',
        phone: ''
      },
      notes: 'Leave at the door',
      tracking_number: 'TRK-1'
    }))

    const order = await store.fetchOrderById(17)

    expect(order).not.toBeNull()
    expect(order).toMatchObject({
      id: '17',
      status: 'delivered',
      statusLabel: 'Delivered',
      paymentStatus: 'collected',
      subtotal: 134,
      shipping: 10,
      discount: 4,
      tax: 3,
      total: 143,
      // The detail count is the sum of line quantities, not item_count.
      itemCount: 6,
      trackingNumber: 'TRK-1',
      notes: 'Leave at the door'
    })

    const [variantLine, plainLine, namelessLine] = order!.items
    expect(variantLine).toMatchObject({
      productId: 91,
      name: 'Linen Shirt',
      price: 49.5,
      quantity: 2,
      color: 'Red',
      size: 'L',
      image: 'https://cdn.example.com/linen.png',
      productSlug: 'linen-shirt'
    })
    // No variant: the line id stands in for the product id.
    expect(plainLine).toMatchObject({
      productId: 2,
      name: 'Plain Tee',
      color: '',
      size: null,
      image: null,
      productSlug: null
    })
    // Empty product name falls back to the variant's product reference.
    expect(namelessLine).toMatchObject({
      productId: 93,
      name: 'Cap',
      color: 'Black',
      size: null,
      productSlug: 'cap'
    })

    expect(order!.shippingAddress).toEqual({
      name: 'Jane Doe',
      street: '1 Test Road, Apt 2',
      city: 'Dhaka',
      state: 'Dhaka',
      zip: '1205',
      country: 'BD',
      phone: '01711111111'
    })
    // Missing address fields degrade to placeholders, never to blanks.
    expect(order!.billingAddress).toEqual({
      name: 'Customer',
      street: '-',
      city: '-',
      state: '-',
      zip: '-',
      country: '-',
      phone: ''
    })
  })

  it('falls back to the flat amount fields when the grouped pricing is missing or partial', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.getById)
      .mockResolvedValueOnce(detailBase({
        subtotal_amount: '80.00',
        shipping_amount: '5.00',
        discount_amount: '2.00',
        tax_amount: '1.00',
        total_amount: '84.00'
      }))
      .mockResolvedValueOnce(detailBase({
        pricing: { subtotal: '9.00' },
        total_amount: '99.00'
      }))

    const flatOnly = await store.fetchOrderById(17)
    expect(flatOnly).toMatchObject({ subtotal: 80, shipping: 5, discount: 2, tax: 1, total: 84 })

    const partial = await store.fetchOrderById(17)
    // Each total falls back field by field: grouped first, flat second.
    expect(partial).toMatchObject({ subtotal: 9, shipping: 0, discount: 0, tax: 0, total: 99 })
  })

  it('derives status labels from the backend, the lookup table or the raw status', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.list).mockResolvedValue([
      summaryBase({ id: 1, status: 'SHIPPED' }),
      summaryBase({ id: 2, status: 'REFUNDED' as OrderStatus }),
      summaryBase({ id: 3, status: 'CANCELLED' })
    ])

    await store.fetchOrders()

    expect(store.orders.map(order => order.statusLabel)).toEqual(['Shipped', 'Refunded', 'Cancelled'])
    expect(store.orders.map(order => order.status)).toEqual(['shipped', 'refunded', 'cancelled'])
  })

  it('refreshes the cached summary when the detail loads', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.list).mockResolvedValue([summaryBase({ status: 'PENDING', total_amount: '10.00' })])
    await store.fetchOrders()

    vi.mocked(ordersApi.getById).mockResolvedValue(detailBase({
      status: 'CANCELLED',
      total_amount: '55.00',
      items: [{
        id: 1,
        product_variant: null,
        product_name: 'Item',
        quantity: 1,
        unit_price: '55.00',
        line_total: '55.00'
      }]
    }))
    const detail = await store.fetchOrderById(17)

    expect(detail?.status).toBe('cancelled')
    expect(store.currentOrder).toMatchObject({ id: '17', status: 'cancelled', total: 55 })
    // The list copy is replaced by the fresher detail mapping.
    expect(store.orders[0]).toMatchObject({ id: '17', status: 'cancelled', total: 55, itemCount: 1 })
  })

  it('cancels a pending order and reloads its state', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.cancel).mockResolvedValue({ id: 17, status: 'CANCELLED', message: 'cancelled' })
    vi.mocked(ordersApi.getById).mockResolvedValue(detailBase({ status: 'CANCELLED' }))
    vi.mocked(ordersApi.list).mockResolvedValue([summaryBase({ status: 'CANCELLED' })])

    const result = await store.cancelOrder(17)
    await flushAll()

    expect(result).toEqual({ success: true })
    expect(vi.mocked(ordersApi.cancel).mock.calls).toEqual([[17]])
    expect(ordersApi.getById).toHaveBeenCalledTimes(1)
    expect(ordersApi.list).toHaveBeenCalledTimes(1)
  })

  it('surfaces backend errors from list, detail and cancel', async () => {
    const store = useOrderStore()

    vi.mocked(ordersApi.list).mockRejectedValue(apiError('Orders unavailable'))
    await store.fetchOrders()
    expect(store.error).toBe('Orders unavailable')

    vi.mocked(ordersApi.getById).mockRejectedValue({})
    expect(await store.fetchOrderById(17)).toBeNull()
    expect(store.error).toBe('Failed to load the order')

    vi.mocked(ordersApi.cancel).mockRejectedValue(apiError('Only pending orders can be cancelled'))
    const cancelled = await store.cancelOrder(17)
    expect(cancelled).toEqual({ success: false, error: 'Only pending orders can be cancelled' })
    expect(store.error).toBe('Only pending orders can be cancelled')
  })
})

// ── Buy again (issue #162) ─────────────────────────────────────

function orderItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    productId: 1,
    name: 'Linen Shirt',
    price: 49.5,
    quantity: 1,
    color: '',
    size: null,
    image: null,
    productSlug: null,
    productRefId: 55,
    ...overrides
  }
}

function responseItem(overrides: Partial<OrderItemResponse> = {}): OrderItemResponse {
  return {
    id: 1,
    product_variant: null,
    product_name: 'Linen Shirt',
    quantity: 1,
    unit_price: '49.50',
    line_total: '49.50',
    ...overrides
  }
}

describe('buy again mapping', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(cartApi.add).mockReset().mockResolvedValue({ id: 1 } as CartItemResponse)
    loadCartMock.mockReset().mockResolvedValue(undefined)
  })

  it('maps items to product-level cart lines and merges the same product', () => {
    const { lines, skipped } = toBuyAgainLines([
      orderItem({ productId: 91, productRefId: 55, quantity: 2, color: 'Red', size: 'L' }),
      orderItem({ productId: 92, productRefId: 55, quantity: 1, color: 'Blue', size: 'M' }),
      orderItem({ productId: 3, name: 'Plain Tee', price: 10, quantity: 3, productRefId: null })
    ])

    // The cart API is product-level: one line per product, quantities merged.
    expect(lines).toEqual([
      { productId: 55, name: 'Linen Shirt', price: 49.5, quantity: 3 }
    ])
    // Nothing resolves to a product: reported by name instead of dropped.
    expect(skipped).toEqual(['Plain Tee'])
  })

  it('re-adds order items from the detail mapping, skipping what resolves no product', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.getById).mockResolvedValue(detailBase({
      items: [
        // Explicit product id on the line wins.
        responseItem({ id: 1, product_id: 77, product_name: 'Explicit Tee', quantity: 2 }),
        // Otherwise the variant's product reference resolves one.
        responseItem({
          id: 2,
          product_name: 'Linen Shirt',
          product_variant: {
            id: 91,
            sku: 'SKU-RED-L',
            name: 'Red / L',
            product: { id: 55, name: 'Linen Shirt', slug: 'linen-shirt' }
          }
        }),
        // A bare product name resolves no id: unavailable for re-add.
        responseItem({
          id: 3,
          product_name: 'Cap',
          quantity: 4,
          product_variant: { id: 93, sku: 'SKU-BLK', name: 'Black', product: 'Cap', product_slug: 'cap' }
        })
      ]
    }))

    const result = await store.buyAgain(17)

    expect(vi.mocked(cartApi.add).mock.calls).toEqual([[77, 2], [55, 1]])
    expect(result.added).toEqual([
      { productId: 77, name: 'Explicit Tee', price: 49.5, quantity: 2 },
      { productId: 55, name: 'Linen Shirt', price: 49.5, quantity: 1 }
    ])
    expect(result.skipped).toEqual(['Cap'])
    // The authoritative cart is pulled once after the successful adds.
    expect(loadCartMock).toHaveBeenCalledTimes(1)
  })

  it('keeps re-adding when the backend rejects a product as unavailable', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.getById).mockResolvedValue(detailBase({
      items: [
        responseItem({ id: 1, product_id: 77, product_name: 'Gone Product' }),
        responseItem({ id: 2, product_id: 78, product_name: 'In Stock Product' })
      ]
    }))
    vi.mocked(cartApi.add)
      .mockRejectedValueOnce(apiError('Product is unavailable'))
      .mockResolvedValueOnce({ id: 2 } as CartItemResponse)

    const result = await store.buyAgain(17)

    expect(result.added).toEqual([
      { productId: 78, name: 'In Stock Product', price: 49.5, quantity: 1 }
    ])
    expect(result.skipped).toEqual(['Gone Product'])
    expect(loadCartMock).toHaveBeenCalledTimes(1)
  })

  it('skips the cart reload when nothing is re-added and reports detail errors', async () => {
    const store = useOrderStore()
    vi.mocked(ordersApi.getById).mockResolvedValue(detailBase({
      items: [responseItem({ id: 1, product_name: 'Plain Tee', product_variant: null })]
    }))

    const nothingResolvable = await store.buyAgain(17)
    expect(nothingResolvable).toEqual({ added: [], skipped: ['Plain Tee'] })
    expect(cartApi.add).not.toHaveBeenCalled()
    expect(loadCartMock).not.toHaveBeenCalled()

    vi.mocked(ordersApi.getById).mockRejectedValue(apiError('Order unavailable'))
    const failed = await store.buyAgain(18)
    expect(failed).toEqual({ added: [], skipped: [] })
    expect(store.error).toBe('Order unavailable')
    expect(loadCartMock).not.toHaveBeenCalled()
  })
})
