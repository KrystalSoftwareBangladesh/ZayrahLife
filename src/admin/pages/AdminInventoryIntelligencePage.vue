<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ErrorState from '@/components/common/ErrorState.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { formatReportCount, formatReportMoney } from '@/stores/admin/reportsStore'
import { useInventoryInsightsStore, type SuggestionRow } from '@/stores/admin/inventoryInsightsStore'
import { usePurchaseStore } from '@/stores/admin/purchaseStore'
import { ADMIN_PERMISSIONS, useAdminPermissions } from '@/composables/useAdminPermissions'

/**
 * Inventory intelligence (issue #187): a movement-derived stock valuation
 * (qty × cost where a purchase cost is known — never invented at 0), a
 * low-stock / reorder-suggestion panel from the restock-insight report,
 * and one-click "Create purchase" that opens the purchase form prefilled
 * with the suggestion's variant lines.
 */
const router = useRouter()
const insights = useInventoryInsightsStore()
const purchaseStore = usePurchaseStore()
// Permission seam (issue #123): creating a purchase from a suggestion.
const { can } = useAdminPermissions()

const coverDaysInput = ref(14)

const canCreatePurchase = computed(() => can(ADMIN_PERMISSIONS.addPurchase))

function applyCoverDays(): void {
  insights.setCoverDays(coverDaysInput.value)
}

function refreshAll(): void {
  void insights.fetchValuation()
  void insights.fetchRestock()
}

/** Seeds the purchase form with the suggestion and opens it. */
function createPurchaseFor(suggestion: SuggestionRow): void {
  const lines = insights.suggestionLines(suggestion)
  if (lines.length === 0) return
  purchaseStore.setPurchasePrefill(lines)
  void router.push({ name: 'admin-purchases' })
}

function hasVariant(suggestion: SuggestionRow): boolean {
  return insights.suggestionLines(suggestion).length > 0
}

onMounted(() => {
  coverDaysInput.value = insights.coverDays
  void insights.fetchValuation()
  void insights.fetchRestock()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Inventory Intelligence</h1>
        <p class="text-gray-500 mt-1">
          Stock valuation from the movement trail, low-stock signals and reorder suggestions
        </p>
      </div>
      <button
        type="button"
        class="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        @click="refreshAll"
      >
        Refresh
      </button>
    </div>

    <!-- ── Stock valuation ─────────────────────────────────────── -->
    <section class="bg-white rounded-xl border border-gray-200 p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-semibold text-gray-900">Stock Valuation</h2>
        <p class="text-xs text-gray-500 max-w-xl">
          Net quantities are aggregated from the inventory movement trail per variant SKU and valued
          <span class="font-medium text-gray-700">qty × unit cost</span> where a cost is known from
          purchase history. Variants without a purchase cost stay unvalued — never counted as ৳0.
        </p>
      </div>

      <div v-if="insights.valuationLoading" class="py-16 text-center text-gray-500">
        Loading movement history and purchase costs…
      </div>
      <ErrorState
        v-else-if="insights.valuationError"
        class="mt-6"
        :message="insights.valuationError"
        @retry="insights.fetchValuation()"
      />
      <template v-else>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <div class="p-4 rounded-lg bg-gray-50 border border-gray-100">
            <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Valued stock</div>
            <div class="text-2xl font-bold text-gray-900 mt-1">{{ formatReportMoney(insights.valuation.totalValue) }}</div>
            <div class="text-xs text-gray-500 mt-1">{{ formatReportCount(insights.valuation.valuedUnits) }} units with a known cost</div>
          </div>
          <div class="p-4 rounded-lg bg-gray-50 border border-gray-100">
            <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Unvalued units</div>
            <div class="text-2xl font-bold text-gray-900 mt-1">{{ formatReportCount(insights.valuation.unvaluedUnits) }}</div>
            <div class="text-xs text-gray-500 mt-1">{{ insights.valuation.unvaluedRows }} variant rows without a purchase cost</div>
          </div>
          <div class="p-4 rounded-lg bg-gray-50 border border-gray-100">
            <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Unattributed movement qty</div>
            <div class="text-2xl font-bold text-gray-900 mt-1">{{ formatReportCount(insights.unattributedQty) }}</div>
            <div class="text-xs text-gray-500 mt-1">movement rows matching no variant SKU</div>
          </div>
          <div class="p-4 rounded-lg bg-gray-50 border border-gray-100">
            <div class="text-xs font-medium uppercase tracking-wide text-gray-500">Valued rows</div>
            <div class="text-2xl font-bold text-gray-900 mt-1">{{ formatReportCount(insights.valuationRows.length) }}</div>
            <div class="text-xs text-gray-500 mt-1">variants with non-zero stock in the trail</div>
          </div>
        </div>

        <EmptyState
          v-if="insights.valuationRows.length === 0"
          title="No stock recorded in the movement trail yet."
          description="Purchases, sales and adjustments will show up here."
        />
        <div v-else class="overflow-x-auto mt-6">
          <table class="w-full">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Unit Cost</th>
                <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Value</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-200">
              <tr v-for="row in insights.valuationRows" :key="row.variantId">
                <td class="px-4 py-3 font-mono text-sm text-gray-600">{{ row.sku }}</td>
                <td class="px-4 py-3 text-gray-900">{{ row.product }}</td>
                <td class="px-4 py-3 text-right text-gray-900">{{ formatReportCount(row.quantity) }}</td>
                <td class="px-4 py-3 text-right text-gray-600">
                  {{ row.unitCost === null ? '—' : formatReportMoney(row.unitCost) }}
                </td>
                <td class="px-4 py-3 text-right font-medium" :class="row.value === null ? 'text-gray-400' : 'text-gray-900'">
                  {{ row.value === null ? '—' : formatReportMoney(row.value) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <!-- ── Low stock & reorder suggestions ─────────────────────── -->
    <section class="bg-white rounded-xl border border-gray-200 p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-gray-900">Low Stock & Reorder Suggestions</h2>
          <p v-if="insights.restock" class="text-sm text-gray-500 mt-1">
            Cover target {{ insights.restock.cover_days }} days at the period's daily sale rate
          </p>
        </div>
        <label class="flex items-center gap-2 text-sm text-gray-600">
          Cover
          <input
            v-model.number="coverDaysInput"
            type="number"
            min="1"
            max="365"
            class="w-20 px-2 py-1.5 border border-gray-300 rounded-lg text-sm"
          />
          days
          <button
            type="button"
            class="px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors"
            @click="applyCoverDays"
          >
            Apply
          </button>
        </label>
      </div>

      <div v-if="insights.restockLoading" class="py-16 text-center text-gray-500">Loading restock suggestions…</div>
      <ErrorState
        v-else-if="insights.restockError"
        class="mt-6"
        :message="insights.restockError"
        @retry="insights.fetchRestock()"
      />
      <EmptyState
        v-else-if="insights.suggestions.length === 0"
        class="mt-6"
        title="Nothing to reorder right now."
        description="Products selling fast against low stock will appear here with a suggested purchase."
      />
      <div v-else class="overflow-x-auto mt-6">
        <table class="w-full">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
              <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sold (period)</th>
              <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Stock</th>
              <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Days of Cover</th>
              <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Suggested Reorder</th>
              <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            <tr v-for="suggestion in insights.suggestions" :key="suggestion.slug">
              <td class="px-4 py-3 font-medium text-gray-900">{{ suggestion.productName }}</td>
              <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(suggestion.soldUnits) }}</td>
              <td class="px-4 py-3 text-right text-gray-600">{{ formatReportCount(suggestion.currentStock) }}</td>
              <td class="px-4 py-3 text-right">
                <span
                  class="px-2 py-1 text-xs font-medium rounded-full"
                  :class="suggestion.daysOfCover <= 3 ? 'bg-red-100 text-red-800' : suggestion.daysOfCover <= 7 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'"
                >
                  {{ formatReportCount(suggestion.daysOfCover) }} days
                </span>
              </td>
              <td class="px-4 py-3 text-right font-semibold text-gray-900">
                {{ formatReportCount(suggestion.suggestedQuantity) }}
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="canCreatePurchase"
                  type="button"
                  class="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors"
                  :class="hasVariant(suggestion)
                    ? 'text-white bg-primary-600 hover:bg-primary-700'
                    : 'text-gray-400 bg-gray-100 cursor-not-allowed'"
                  :disabled="!hasVariant(suggestion)"
                  :title="hasVariant(suggestion) ? 'Open the purchase form seeded with this suggestion' : 'No product variant found for this product'"
                  @click="createPurchaseFor(suggestion)"
                >
                  Create purchase
                </button>
                <span v-else class="text-xs text-gray-400">Purchase permission required</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
