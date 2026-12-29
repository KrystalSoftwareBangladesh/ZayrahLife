<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PermissionEntry } from '@/api/types'

/**
 * Read-only permission reference (issue #150) — `GET /api/v1/permissions/`,
 * used on the roles page so staff can look codenames up while editing roles.
 */

const props = defineProps<{
  permissions: PermissionEntry[]
  loading: boolean
  error: string | null
}>()

const search = ref('')

const filtered = computed(() => {
  const query = search.value.trim().toLowerCase()
  if (!query) return props.permissions
  return props.permissions.filter(permission =>
    permission.codename.toLowerCase().includes(query) ||
    permission.name.toLowerCase().includes(query)
  )
})
</script>

<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200">
    <div class="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-4">
      <h3 class="text-lg font-semibold text-gray-900">Permission Reference</h3>
      <input
        v-model="search"
        type="text"
        placeholder="Search codenames..."
        class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 w-64"
      />
    </div>

    <div v-if="loading" class="p-8 text-center text-gray-500">Loading permissions...</div>
    <div v-else-if="error" class="p-8 text-center text-red-500">{{ error }}</div>
    <div v-else-if="filtered.length === 0" class="p-8 text-center text-gray-500">No permissions found.</div>
    <div v-else class="max-h-80 overflow-y-auto">
      <table class="w-full">
        <thead class="bg-gray-50 border-b border-gray-200 sticky top-0">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Permission</th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Codename</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="permission in filtered" :key="permission.id">
            <td class="px-6 py-2 text-sm text-gray-900">{{ permission.name }}</td>
            <td class="px-6 py-2 text-sm text-gray-500 font-mono">{{ permission.codename }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="px-6 py-3 border-t border-gray-200 text-xs text-gray-500">
      {{ permissions.length }} permissions · read-only reference
    </div>
  </div>
</template>
