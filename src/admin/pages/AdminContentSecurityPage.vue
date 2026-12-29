<script setup lang="ts">
import { ref } from 'vue'
import ContentSecurityRulesPanel from '@/components/admin/contentsecurity/ContentSecurityRulesPanel.vue'
import ContentSecurityScansPanel from '@/components/admin/contentsecurity/ContentSecurityScansPanel.vue'
import ContentSecurityFindingsPanel from '@/components/admin/contentsecurity/ContentSecurityFindingsPanel.vue'

/**
 * Content security admin suite (issue #135): detection rules, scan runs
 * and findings triage over `/api/v1/content-security/*`.
 */
const tab = ref<'rules' | 'scans' | 'findings'>('rules')

const tabs = [
  { key: 'rules', label: 'Detection Rules' },
  { key: 'scans', label: 'Scans' },
  { key: 'findings', label: 'Findings' }
] as const
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Content Security</h1>
      <p class="text-gray-500 mt-1">
        Detection rules, content scans and findings triage
      </p>
    </div>

    <div class="flex gap-2">
      <button
        v-for="item in tabs"
        :key="item.key"
        class="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
        :class="tab === item.key
          ? 'bg-primary-600 text-white'
          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'"
        @click="tab = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <ContentSecurityRulesPanel v-if="tab === 'rules'" />
    <ContentSecurityScansPanel v-else-if="tab === 'scans'" />
    <ContentSecurityFindingsPanel v-else />
  </div>
</template>
