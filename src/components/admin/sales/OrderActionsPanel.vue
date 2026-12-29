<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmModal from '@/components/admin/ConfirmModal.vue'
import type { AdminOrder } from '@/stores/admin/orderStore'
import { useOrderStore } from '@/stores/admin/orderStore'
import { useAdminPermissions, ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

/**
 * Admin order actions (issue #145): mark-paid for collected Cash on
 * Delivery website orders, the staff PDFs (invoice / packing slip) and the
 * printable order view. Mark-paid follows the P53 state rule — it only
 * appears for DELIVERED + WEBSITE + COD + UNPAID orders when the signed-in
 * user holds `sale_api.collect_sale_payment`.
 */

const props = defineProps<{
  order: AdminOrder
}>()

const emit = defineEmits<{
  (_e: 'print'): void
}>()

const orderStore = useOrderStore()
// `view_sale` is the standard model permission behind the staff PDFs.
const { can } = useAdminPermissions()

const canViewSaleDocs = computed(() => can(ADMIN_PERMISSIONS.viewSale))
const canMarkPaid = computed(() => orderStore.canMarkOrderPaid(props.order.apiId))

const busy = ref<'mark-paid' | 'invoice' | 'packing-slip' | null>(null)
const showMarkPaidConfirm = ref(false)

async function confirmMarkPaid(): Promise<void> {
  showMarkPaidConfirm.value = false
  if (busy.value) return
  busy.value = 'mark-paid'
  // On success the store replaces the order from the refreshed sale.
  await orderStore.markOrderPaid(props.order.apiId)
  busy.value = null
}

async function download(kind: 'invoice' | 'packing-slip'): Promise<void> {
  if (busy.value) return
  busy.value = kind
  const result = kind === 'invoice'
    ? await orderStore.downloadInvoicePdf(props.order.apiId)
    : await orderStore.downloadPackingSlipPdf(props.order.apiId)
  busy.value = null
  if (!result.success) return
}
</script>

<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <h3 class="text-lg font-semibold text-gray-900 mb-4">Order Actions</h3>

    <div class="space-y-3">
      <button
        v-if="canMarkPaid"
        :disabled="busy !== null"
        class="w-full px-3 py-2 text-sm font-medium rounded-md bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-60"
        @click="showMarkPaidConfirm = true"
      >
        {{ busy === 'mark-paid' ? 'Marking Paid...' : 'Mark Paid (COD Collected)' }}
      </button>

      <button
        v-if="canViewSaleDocs"
        :disabled="busy !== null"
        class="w-full px-3 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-60"
        @click="download('invoice')"
      >
        {{ busy === 'invoice' ? 'Preparing Invoice...' : 'Download Invoice PDF' }}
      </button>

      <button
        v-if="canViewSaleDocs"
        :disabled="busy !== null"
        class="w-full px-3 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-60"
        @click="download('packing-slip')"
      >
        {{ busy === 'packing-slip' ? 'Preparing Packing Slip...' : 'Download Packing Slip' }}
      </button>

      <button
        class="w-full px-3 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
        @click="emit('print')"
      >
        Print Order
      </button>

      <p v-if="orderStore.error" class="text-xs text-red-600">
        {{ orderStore.error }}
      </p>
      <p v-if="!canViewSaleDocs" class="text-xs text-gray-500">
        Staff PDFs need the sale view permission.
      </p>
    </div>

    <ConfirmModal
      :show="showMarkPaidConfirm"
      title="Mark Order Paid"
      :message="`Record the Cash on Delivery payment for order ${order.id} as collected?`"
      confirm-text="Mark Paid"
      variant="primary"
      @confirm="confirmMarkPaid"
      @cancel="showMarkPaidConfirm = false"
    />
  </div>
</template>
