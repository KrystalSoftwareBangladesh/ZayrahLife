<script setup lang="ts">
import { computed } from 'vue'
import type { EmailContactImportReport, SmsContactImportReport } from '@/api/types'

/** The import report the backend answers preview and import with. */
const props = defineProps<{
  report: EmailContactImportReport | SmsContactImportReport | null
}>()

interface ReportStat {
  label: string
  value: number
  emphasis?: 'good' | 'warn' | 'bad'
}

const stats = computed<ReportStat[]>(() => {
  const report = props.report
  if (!report) return []
  const rows: ReportStat[] = [
    { label: 'Rows read', value: report.total_rows },
    { label: 'Valid', value: report.valid },
    { label: 'Will be added', value: report.to_add, emphasis: 'good' },
    { label: 'Duplicates in file', value: report.duplicates_in_file },
  ]
  if ('leading_zero_added' in report) {
    rows.push({ label: 'Leading 0 restored', value: report.leading_zero_added })
  }
  rows.push(
    { label: 'Already in list', value: report.already_in_list },
    { label: 'On the do-not-message list', value: report.do_not_message, emphasis: 'warn' },
    { label: 'Already customers', value: report.already_customers },
    { label: 'Invalid', value: report.invalid, emphasis: 'bad' }
  )
  return rows
})

const sampleRows = computed<Array<{ label: string; name: string }>>(() => {
  const report = props.report
  if (!report) return []
  return report.samples.map(sample => {
    const row = sample as { email?: string; phone?: string; name: string }
    return { label: row.email ?? row.phone ?? '', name: row.name }
  })
})
</script>

<template>
  <div v-if="report" class="space-y-3">
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="p-2.5 rounded-lg border text-sm"
        :class="{
          'bg-green-50 border-green-200': stat.emphasis === 'good',
          'bg-amber-50 border-amber-200': stat.emphasis === 'warn',
          'bg-red-50 border-red-200': stat.emphasis === 'bad',
          'bg-gray-50 border-gray-200': !stat.emphasis
        }"
      >
        <p class="text-xs text-gray-500">{{ stat.label }}</p>
        <p class="font-semibold text-gray-900">{{ stat.value }}</p>
      </div>
    </div>

    <div v-if="report.invalid_rows.length > 0">
      <h4 class="text-sm font-medium text-gray-700 mb-1">Rejected rows ({{ report.invalid }})</h4>
      <div class="border border-gray-200 rounded-lg overflow-hidden">
        <table class="min-w-full divide-y divide-gray-200 text-sm">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Row</th>
              <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Value</th>
              <th class="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="row in report.invalid_rows" :key="`${row.row}-${row.value}`">
              <td class="px-3 py-2 text-gray-600">{{ row.row }}</td>
              <td class="px-3 py-2 text-gray-900">{{ row.value }}</td>
              <td class="px-3 py-2 text-gray-600">{{ row.reason }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="sampleRows.length > 0">
      <h4 class="text-sm font-medium text-gray-700 mb-1">First to be added</h4>
      <ul class="text-sm text-gray-700 space-y-0.5">
        <li v-for="sample in sampleRows" :key="sample.label">
          {{ sample.label }}
          <span v-if="sample.name" class="text-gray-500">— {{ sample.name }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
