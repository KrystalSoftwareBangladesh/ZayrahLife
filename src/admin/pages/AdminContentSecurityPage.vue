<script setup lang="ts">
import ContentSecurityRulesPanel from '@/components/admin/contentsecurity/ContentSecurityRulesPanel.vue'

/**
 * Content security admin suite (issue #135): detection rules, scan runs
 * and findings triage over `/api/v1/content-security/*`.
 */
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Content Security</h1>
      <p class="text-gray-500 mt-1">
        Detection rules, content scans and findings triage
      </p>
    </div>

    <ContentSecurityRulesPanel />
  </div>
</template>
