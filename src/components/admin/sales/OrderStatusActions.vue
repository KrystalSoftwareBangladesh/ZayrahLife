<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AdminOrder } from '@/stores/admin/orderStore'
import { useOrderStore } from '@/stores/admin/orderStore'
import { ADMIN_PERMISSIONS, useAdminPermissions } from '@/composables/useAdminPermissions'

/**
 * Status workflow buttons (issue #152): one button per allowed allowed
 * next status from the `GET /api/v1/sales/statuses/` transitions map, gated
 * by the `sale_api.change_sale` permission.
 */

const props = defineProps<{
  order: AdminOrder
}>()

const orderStore = useOrderStore()
const { can } = useAdminPermissions()

const busy = ref(false)

const nextStatuses = computed(() => {
  if (!can(ADMIN_PERMISSIONS.changeSale)) return []
  return orderStore
    .getAvailableStatuses(props.order.status)
    .filter(option => !orderStore.statusValuesMatch(option.value, props.order.status))
    .slice(0, 3)
})

async function moveTo(value: string): Promise<void> {
  if (busy.value) return
  busy.value = true
  await orderStore.updateOrderStatus(props.order.apiId, value)
  busy.value = false
}
</script>

<template>
  <div class="flex flex-wrap gap-1">
    <button
      v-for="option in nextStatuses"
      :key="option.value"
      :disabled="busy"
      class="px-2 py-1 text-xs font-medium rounded-md border border-primary-200 text-primary-700 hover:bg-primary-50 disabled:opacity-60"
      :title="`Move to ${option.label}`"
      @click="moveTo(option.value)"
    >
      {{ option.label }}
    </button>
    <span v-if="nextStatuses.length === 0" class="text-xs text-gray-400">—</span>
  </div>
</template>
