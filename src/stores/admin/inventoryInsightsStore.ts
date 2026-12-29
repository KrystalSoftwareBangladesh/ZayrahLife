import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { inventoryApi } from '@/api/inventory'
import { productsApi, productVariantsApi } from '@/api/products'
import { purchasesApi } from '@/api/purchases'
import { formatApiError } from '@/utils/apiErrors'
import type { PurchasePrefillLine } from '@/stores/admin/purchaseStore'
import type {
  InventoryMovement,
  ProductList,
  ProductVariantList,
  PurchaseDetail,
  RestockInsightProduct,
  RestockInsightReport
} from '@/api/types'

/**
 * Inventory intelligence (issue #187):
 *
 * 1. **Stock valuation** — the movements of `/api/v1/inventory-movements/`
 *    are aggregated client-side per variant (their rows carry the variant
 *    display string, not an id, so the SKU inside that string is the join
 *    key) and valued `qty × cost` where a cost is known. Costs come from
 *    the latest non-cancelled purchase lines (`unit_cost`); a variant with
 *    no purchase history stays **unvalued** — never valued at 0.
 * 2. **Low stock & reorder suggestions** — `GET
 *    /api/v1/products/reports/restock-insight/` plus a suggested reorder
 *    quantity that covers the configured days at the period's sale rate.
 * 3. **Create-purchase prefill** — a suggestion seeds the purchase form
 *    through `usePurchaseStore().setPurchasePrefill` (issue #187 seam).
 *
 * All math below is pure so the valuation and suggestion numbers are
 * unit-tested; the store only fetches and wires.
 */

// ── Pure valuation math (tested) ─────────────────────────────────

export interface VariantRef {
  id: number
  sku: string
  /** The product display name the variant row embeds. */
  product: string
}

export interface MovementQty {
  /** Net movement quantity per variant SKU. */
  qtyBySku: Map<string, number>
  /** Movement quantity whose row could not be attributed to any variant. */
  unattributed: number
}

function normalizeSku(value: string): string {
  return value.trim().toUpperCase()
}

/**
 * Aggregates signed movement quantities per variant SKU. A movement row
 * names its variant by display string, so it is attributed to the variant
 * whose SKU appears inside that string (the longest matching SKU wins when
 * SKUs overlap). Rows that match no variant are reported separately —
 * totals never silently drop stock.
 */
export function attributeMovementQty(movements: InventoryMovement[], variants: VariantRef[]): MovementQty {
  const qtyBySku = new Map<string, number>()
  let unattributed = 0

  const knownSkus = variants
    .map(variant => normalizeSku(variant.sku))
    .filter(sku => sku.length > 0)
    .sort((a, b) => b.length - a.length)

  movements.forEach(movement => {
    const label = (movement.product_variant || '').toUpperCase()
    const match = knownSkus.find(sku => label.includes(sku))
    if (match) {
      qtyBySku.set(match, (qtyBySku.get(match) ?? 0) + movement.quantity)
    } else {
      unattributed += movement.quantity
    }
  })

  return { qtyBySku, unattributed }
}

export interface PurchaseCostLine {
  sku: string
  unitCost: string | number
  /** `purchase_date` of the owning purchase; later lines win. */
  purchaseDate: string
  status: string
}

/**
 * The latest known unit cost per SKU from purchase lines. Cancelled
 * purchases are ignored and the most recent `purchase_date` wins.
 */
export function costBySkuFromPurchases(lines: PurchaseCostLine[]): Map<string, number> {
  const costs = new Map<string, { cost: number; date: string }>()

  lines.forEach(line => {
    if (line.status === 'CANCELLED') return
    const sku = normalizeSku(line.sku)
    if (!sku) return
    const cost = Number(line.unitCost)
    if (!Number.isFinite(cost) || cost < 0) return

    const existing = costs.get(sku)
    if (!existing || line.purchaseDate >= existing.date) {
      costs.set(sku, { cost, date: line.purchaseDate })
    }
  })

  return new Map(Array.from(costs.entries()).map(([sku, entry]) => [sku, entry.cost]))
}

export interface ValuationRow {
  variantId: number
  sku: string
  product: string
  /** Net quantity derived from the movement trail. */
  quantity: number
  /** Latest purchase cost, or `null` when no cost is known. */
  unitCost: number | null
  /** `quantity × unitCost`, or `null` while the cost is unknown. */
  value: number | null
}

/** One row per variant carrying stock: `qty × cost` where a cost is known. */
export function buildValuationRows(
  variants: VariantRef[],
  qtyBySku: Map<string, number>,
  costs: Map<string, number>
): ValuationRow[] {
  return variants
    .map(variant => {
      const sku = normalizeSku(variant.sku)
      const quantity = qtyBySku.get(sku) ?? 0
      const cost = costs.get(sku)
      const unitCost = cost === undefined ? null : cost
      return {
        variantId: variant.id,
        sku: variant.sku,
        product: variant.product,
        quantity,
        unitCost,
        value: unitCost === null ? null : Number((quantity * unitCost).toFixed(2))
      }
    })
    .filter(row => row.quantity !== 0)
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
}

export interface ValuationTotals {
  totalValue: number
  valuedUnits: number
  unvaluedUnits: number
  unvaluedRows: number
}

export function valuationTotals(rows: ValuationRow[]): ValuationTotals {
  const totals: ValuationTotals = {
    totalValue: 0,
    valuedUnits: 0,
    unvaluedUnits: 0,
    unvaluedRows: 0
  }

  rows.forEach(row => {
    if (row.value === null) {
      totals.unvaluedUnits += row.quantity
      totals.unvaluedRows += 1
    } else {
      totals.totalValue += row.value
      totals.valuedUnits += row.quantity
    }
  })

  totals.totalValue = Number(totals.totalValue.toFixed(2))
  return totals
}

// ── Reorder suggestions (pure, tested) ────────────────────────────

export interface SuggestionRow {
  productName: string
  slug: string
  soldUnits: number
  currentStock: number
  daysOfCover: number
  /** Units to order to cover `coverDays` at the period's daily sale rate. */
  suggestedQuantity: number
}

export function reorderQuantity(input: {
  soldUnits: number
  currentStock: number
  periodDays: number
  coverDays: number
}): number {
  const periodDays = Math.max(1, Math.round(input.periodDays))
  const coverDays = Math.max(0, Math.round(input.coverDays))
  const dailyRate = Math.max(0, input.soldUnits) / periodDays
  const target = dailyRate * coverDays
  return Math.max(0, Math.ceil(target - Math.max(0, input.currentStock)))
}

export function restockSuggestionRows(report: RestockInsightReport): SuggestionRow[] {
  return report.products.map((product: RestockInsightProduct) => ({
    productName: product.product_name,
    slug: product.slug,
    soldUnits: product.sold_units,
    currentStock: product.current_stock,
    daysOfCover: product.days_of_cover,
    suggestedQuantity: reorderQuantity({
      soldUnits: product.sold_units,
      currentStock: product.current_stock,
      periodDays: report.period.days,
      coverDays: report.cover_days
    })
  }))
}

// ── Purchase prefill mapping (pure, tested) ───────────────────────

export interface PrefillContext {
  /** Variant rows of the product (variants list, matched by display name). */
  variants: Array<Pick<VariantRef, 'id' | 'sku'>>
  /** Latest purchase cost per SKU, when known. */
  costs: Map<string, number>
  quantity: number
}

/**
 * Seeds the purchase form with one line for the product's first variant,
 * carrying the suggested quantity and the latest known cost (0 when the
 * variant has no purchase history — the buyer fills the real cost).
 */
export function suggestionPrefillLines(context: PrefillContext): PurchasePrefillLine[] {
  const [variant] = context.variants
  if (!variant) return []
  const sku = normalizeSku(variant.sku)
  return [
    {
      productId: 0,
      productVariantId: variant.id,
      sku: variant.sku,
      quantity: Math.max(1, Math.round(context.quantity)),
      unitCost: costsOrZero(context.costs, sku)
    }
  ]
}

function costsOrZero(costs: Map<string, number>, sku: string): number {
  const cost = costs.get(sku)
  return cost === undefined ? 0 : cost
}

/** The product display name matching between variant rows and report rows. */
export function normalizeProductName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

// ── Store ────────────────────────────────────────────────────────

interface VariantValuationSource extends VariantRef {
  currentStock: number
}

export const useInventoryInsightsStore = defineStore('adminInventoryInsights', () => {
  const variants = ref<VariantValuationSource[]>([])
  const movements = ref<InventoryMovement[]>([])
  const costs = ref<Map<string, number>>(new Map())
  const productIdsByName = ref<Map<string, number>>(new Map())

  const valuationLoading = ref(false)
  const valuationError = ref<string | null>(null)

  const restock = ref<RestockInsightReport | null>(null)
  const restockLoading = ref(false)
  const restockError = ref<string | null>(null)
  const restockDays = ref(30)
  const coverDays = ref(14)

  /** Net movement quantity per SKU plus the rows that matched no variant. */
  const movementQty = computed<MovementQty>(() => attributeMovementQty(movements.value, variants.value))

  const valuationRows = computed<ValuationRow[]>(() => {
    const { qtyBySku } = movementQty.value
    return buildValuationRows(variants.value, qtyBySku, costs.value)
  })

  const valuation = computed<ValuationTotals>(() => valuationTotals(valuationRows.value))

  /** Movement quantity that matched no variant SKU (shown, never dropped). */
  const unattributedQty = computed(() => movementQty.value.unattributed)

  const suggestions = computed<SuggestionRow[]>(() =>
    restock.value ? restockSuggestionRows(restock.value) : []
  )

  async function fetchAllVariantPages(): Promise<ProductVariantList[]> {
    const rows: ProductVariantList[] = []
    let page = 1
    while (page <= 50) {
      const response = await productVariantsApi.list({ page, page_size: 200 })
      rows.push(...response.results)
      if (!response.next) break
      page += 1
    }
    return rows
  }

  async function fetchAllMovementPages(): Promise<InventoryMovement[]> {
    const rows: InventoryMovement[] = []
    let page = 1
    while (page <= 50) {
      const response = await inventoryApi.listMovements({ page, page_size: 200, ordering: 'id' })
      rows.push(...response.results)
      if (!response.next) break
      page += 1
    }
    return rows
  }

  async function fetchAllProductPages(): Promise<ProductList[]> {
    const rows: ProductList[] = []
    let page = 1
    while (page <= 50) {
      const response = await productsApi.list({ page, page_size: 100 })
      rows.push(...response.results)
      if (!response.next) break
      page += 1
    }
    return rows
  }

  /**
   * The known unit costs from up to 20 confirmed purchases (the purchase
   * list has no ordering filter, so `costBySkuFromPurchases` picks the
   * latest `purchase_date` among the fetched rows).
   */
  async function fetchPurchaseCosts(): Promise<Map<string, number>> {
    const listing = await purchasesApi.list({ page: 1, page_size: 20, status: 'CONFIRMED' })
    const details = await Promise.all(
      listing.results.map(async purchase => {
        try {
          return await purchasesApi.getById(purchase.id)
        } catch {
          return null
        }
      })
    )

    const lines: PurchaseCostLine[] = []
    details.forEach((detail: PurchaseDetail | null) => {
      if (!detail) return
      detail.items.forEach(item => {
        lines.push({
          sku: item.product_variant?.sku ?? '',
          unitCost: item.unit_cost,
          purchaseDate: detail.purchase_date,
          status: detail.status
        })
      })
    })
    return costBySkuFromPurchases(lines)
  }

  async function fetchValuation(): Promise<void> {
    valuationLoading.value = true
    valuationError.value = null
    try {
      const [variantRows, movementRows, productRows, costMap] = await Promise.all([
        fetchAllVariantPages(),
        fetchAllMovementPages(),
        fetchAllProductPages(),
        fetchPurchaseCosts()
      ])
      variants.value = variantRows.map((variant: ProductVariantList) => ({
        id: variant.id,
        sku: variant.sku,
        product: String(variant.product || ''),
        currentStock: variant.current_stock ?? 0
      }))
      movements.value = movementRows
      costs.value = costMap
      productIdsByName.value = new Map(
        productRows.map((product: ProductList) => [normalizeProductName(product.name), product.id])
      )
    } catch (err) {
      valuationError.value = formatApiError(err, 'Failed to load the stock valuation')
      variants.value = []
      movements.value = []
      costs.value = new Map()
    } finally {
      valuationLoading.value = false
    }
  }

  async function fetchRestock(): Promise<void> {
    restockLoading.value = true
    restockError.value = null
    try {
      const response = await productsApi.restockInsight({
        days: restockDays.value,
        cover_days: coverDays.value
      })
      restock.value = response.data
    } catch (err) {
      restock.value = null
      restockError.value = formatApiError(err, 'Failed to load the restock insight')
    } finally {
      restockLoading.value = false
    }
  }

  function setCoverDays(value: number): void {
    if (!Number.isFinite(value)) return
    coverDays.value = Math.min(365, Math.max(1, Math.round(value)))
    void fetchRestock()
  }

  /**
   * Purchase-form lines for one suggestion: the product's first variant,
   * the suggested quantity and the latest known cost. The product id is
   * resolved from the catalog rows so the purchase form preselects it.
   */
  function suggestionLines(suggestion: SuggestionRow): PurchasePrefillLine[] {
    const productVariants = variants.value
      .filter(variant => normalizeProductName(variant.product) === normalizeProductName(suggestion.productName))
      .map(variant => ({ id: variant.id, sku: variant.sku }))

    const lines = suggestionPrefillLines({
      variants: productVariants,
      costs: costs.value,
      quantity: suggestion.suggestedQuantity
    })

    const productId = productIdsByName.value.get(normalizeProductName(suggestion.productName)) ?? 0
    return lines.map(line => ({ ...line, productId }))
  }

  return {
    valuationRows,
    valuation,
    unattributedQty,
    valuationLoading,
    valuationError,
    restock,
    suggestions,
    restockLoading,
    restockError,
    restockDays,
    coverDays,
    fetchValuation,
    fetchRestock,
    setCoverDays,
    suggestionLines
  }
})
