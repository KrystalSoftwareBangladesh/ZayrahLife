import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { cartApi } from '@/api/cart'
import { useAuthStore } from '@/stores/auth'
import type { ApiError, CartItemResponse, CartProductRef } from '@/api/types'

interface CartProduct {
  id: number
  name: string
  price: number
  images: string[]
  stock: number
}

export interface CartItem {
  /** Product id (also the storefront product link target). */
  id: number
  /** Server cart line id, once the line exists on the backend. */
  cartItemId?: number
  /** Variant selection kept for display only — the cart API is product-level. */
  variantId?: number
  name: string
  price: number
  image: string
  quantity: number
  selectedColor: string | null
  selectedSize: string | null
  stock: number
}

interface InternalCartItem extends CartItem {
  /** Per-line queue that serialises the server mutations for this line. */
  sync?: Promise<void>
}

/** Fallback when the backend sends no stock figure: keeps the quantity picker usable. */
const UNKNOWN_STOCK = 999

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function resolveImage(product: CartProductRef): string {
  const defaultImage = product.default_image
  if (typeof defaultImage === 'string' && defaultImage) return defaultImage
  if (defaultImage && typeof defaultImage === 'object' && defaultImage.image) return defaultImage.image

  const first = product.images?.[0]
  if (typeof first === 'string' && first) return first
  if (first && typeof first === 'object' && first.image) return first.image

  if (typeof product.image === 'string' && product.image) return product.image

  return '/logo.png'
}

function toLocalItem(item: CartItemResponse): InternalCartItem {
  const product = item.product ?? ({} as CartProductRef)
  return {
    id: Number(product.id),
    cartItemId: item.id,
    name: product.name || 'Product',
    price: toNumber(product.current_selling_price ?? product.price),
    image: resolveImage(product),
    quantity: toNumber(item.quantity) || 1,
    selectedColor: null,
    selectedSize: null,
    stock: toNumber(product.stock ?? product.current_stock) || UNKNOWN_STOCK
  }
}

function formatCartError(err: unknown, fallback: string): string {
  const apiError = err as ApiError
  return apiError?.message || fallback
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<InternalCartItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const authStore = useAuthStore()

  const itemCount = computed(() => {
    return items.value.reduce((total, item) => total + item.quantity, 0)
  })

  const subtotal = computed(() => {
    return items.value.reduce((total, item) => total + (item.price * item.quantity), 0)
  })

  const shipping = computed(() => {
    return subtotal.value > 100 ? 0 : 5.99
  })

  const tax = computed(() => {
    return subtotal.value * 0.08
  })

  const total = computed(() => {
    return subtotal.value + shipping.value + tax.value
  })

  /**
   * Serialises the server mutations of one line. Each run reads the freshest
   * local state, so the backend converges on the last change even when the
   * user edits a line quickly.
   */
  function scheduleSync(line: InternalCartItem): void {
    if (!authStore.isAuthenticated) return

    const task = async () => {
      if (!items.value.includes(line)) {
        // The line left the cart before (or while) it reached the server. Only
        // delete the row when no current line still references it (a reconcile
        // may have replaced the line objects after a reload of the cart).
        const stillReferenced = items.value.some(item => item.cartItemId === line.cartItemId)
        if (line.cartItemId != null && !stillReferenced) {
          await cartApi.remove(line.cartItemId)
          line.cartItemId = undefined
        }
        return
      }

      if (line.cartItemId == null) {
        const created = await cartApi.add(line.id, line.quantity)
        if (created && typeof created.id === 'number') {
          line.cartItemId = created.id
        } else {
          // The backend returned no line id: pick it up from the server state
          // so the next change updates this line instead of adding a new one.
          await assignMissingIds()
        }
      } else {
        await cartApi.update(line.cartItemId, line.quantity)
      }
    }

    line.sync = (line.sync ?? Promise.resolve())
      .then(task)
      .catch(() => {
        // Pull the authoritative state instead of guessing.
        void loadCart()
      })
  }

  async function loadCart(): Promise<void> {
    if (!authStore.isAuthenticated) return

    loading.value = true
    try {
      const response = await cartApi.list()
      items.value = response.map(toLocalItem)
      error.value = null
    } catch (err) {
      error.value = formatCartError(err, 'Failed to load your cart')
    } finally {
      loading.value = false
    }
  }

  /** Matches server line ids onto local lines that do not have one yet. */
  async function assignMissingIds(): Promise<void> {
    try {
      const response = await cartApi.list()
      for (const line of items.value) {
        if (line.cartItemId != null) continue
        const match = response.find(item => Number(item.product?.id) === line.id)
        if (match) line.cartItemId = match.id
      }
    } catch {
      void loadCart()
    }
  }

  function addItem(
    product: CartProduct,
    quantity = 1,
    selectedColor: string | null = null,
    selectedSize: string | null = null,
    variantPrice?: number,
    variantId?: number
  ) {
    // The cart API is product-level: one line per product, re-adding merges.
    const existingItem = items.value.find(item => item.id === product.id)

    if (existingItem) {
      existingItem.quantity += quantity
      existingItem.variantId = variantId
      existingItem.selectedColor = selectedColor
      existingItem.selectedSize = selectedSize
      scheduleSync(existingItem)
      return
    }

    const line: InternalCartItem = {
      id: product.id,
      variantId,
      name: product.name,
      price: variantPrice ?? product.price,
      image: product.images?.[0] ?? '/logo.png',
      quantity,
      selectedColor,
      selectedSize,
      stock: product.stock || UNKNOWN_STOCK
    }

    items.value.push(line)
    scheduleSync(line)
  }

  function removeItem(itemIndex: number) {
    const removed = items.value.splice(itemIndex, 1)[0]
    if (removed) scheduleSync(removed)
  }

  function updateQuantity(itemIndex: number, quantity: number) {
    const line = items.value[itemIndex]
    if (!line) return

    if (quantity <= 0) {
      removeItem(itemIndex)
      return
    }

    line.quantity = quantity
    scheduleSync(line)
  }

  function clearCart() {
    const cleared = items.value.splice(0, items.value.length)
    cleared.forEach(scheduleSync)
  }

  /** Clears the local cart only — for after checkout, when the backend has
   *  already emptied the server cart. */
  function clearLocal() {
    items.value = []
    error.value = null
  }

  // Cart state follows the account session:
  // - signed in: the server cart is the source of truth (survives reloads)
  // - signed out: local cart only; it merges into the account cart on sign-in
  watch(
    () => authStore.isAuthenticated,
    async (authed) => {
      if (!authed) {
        items.value = []
        error.value = null
        return
      }

      // Remember the variant selection of guest lines across the merge; the
      // server keeps only product + quantity.
      const variantByProduct = new Map<number, {
        variantId?: number
        selectedColor: string | null
        selectedSize: string | null
      }>()
      for (const line of items.value) {
        if (line.cartItemId == null && !variantByProduct.has(line.id)) {
          variantByProduct.set(line.id, {
            variantId: line.variantId,
            selectedColor: line.selectedColor,
            selectedSize: line.selectedSize
          })
        }
      }

      for (const line of items.value) {
        if (line.cartItemId != null) continue
        try {
          await cartApi.add(line.id, line.quantity)
        } catch {
          // One failing line must not block the rest of the merge.
        }
      }

      await loadCart()

      for (const line of items.value) {
        const meta = variantByProduct.get(line.id)
        if (meta && line.selectedColor == null && line.selectedSize == null) {
          line.variantId = meta.variantId
          line.selectedColor = meta.selectedColor
          line.selectedSize = meta.selectedSize
        }
      }
    }
  )

  return {
    items,
    loading,
    error,
    itemCount,
    subtotal,
    shipping,
    tax,
    total,
    loadCart,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    clearLocal
  }
})
