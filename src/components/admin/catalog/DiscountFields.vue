<script setup lang="ts">
import FormInput from '@/components/admin/FormInput.vue'
import FormSelect from '@/components/admin/FormSelect.vue'
import type { DiscountType } from '@/api/types'

/** The form state (datetime-local strings; converted to ISO on submit). */
export interface DiscountFormState {
  discount_type: DiscountType
  discount_value: string
  starts_at: string
  ends_at: string
}

const props = defineProps<{
  modelValue: DiscountFormState
  /** Compact layout for the bulk-action modal. */
  compact?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: DiscountFormState] }>()

const setField = <K extends keyof DiscountFormState>(key: K, value: DiscountFormState[K]): void => {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

const typeOptions: Array<{ value: DiscountType; label: string }> = [
  { value: 'PERCENTAGE', label: 'Percentage off' },
  { value: 'FLAT', label: 'Flat amount off' }
]
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-4">
      <FormSelect
        :model-value="props.modelValue.discount_type"
        label="Discount type"
        :options="typeOptions"
        @update:model-value="setField('discount_type', $event as DiscountType)"
      />
      <FormInput
        :model-value="props.modelValue.discount_value"
        label="Value"
        type="number"
        step="0.01"
        :placeholder="props.modelValue.discount_type === 'PERCENTAGE' ? 'e.g. 10 for 10%' : 'e.g. 100 for ৳100 off'"
        @update:model-value="setField('discount_value', String($event))"
      />
    </div>

    <div :class="props.compact ? 'grid grid-cols-2 gap-4' : 'space-y-4'">
      <FormInput
        :model-value="props.modelValue.starts_at"
        label="Starts at (optional)"
        type="datetime-local"
        @update:model-value="setField('starts_at', String($event))"
      />
      <FormInput
        :model-value="props.modelValue.ends_at"
        label="Ends at (optional)"
        type="datetime-local"
        @update:model-value="setField('ends_at', String($event))"
      />
    </div>

    <p class="text-xs text-gray-500">
      Leave both dates empty for a permanent discount, or set both for a scheduled one.
    </p>
  </div>
</template>
