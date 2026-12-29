import type { ContentSecurityRuleFamily } from '@/api/types'
import { ADMIN_PERMISSIONS } from '@/composables/useAdminPermissions'

/**
 * Permission seam for the content-security suite, resolved against the
 * backend (`content_security_api`):
 *
 * - rule CRUD is plain Django model permissioning
 *   (`ModelPermissionAccess`), so each family is its own
 *   `view_/add_/change_/delete_<model>` quartet — a role can own one rule
 *   family without owning the rest;
 * - scans need the custom `run_content_scan` on the run/rescan actions;
 * - findings carry the custom `review_content_scan_finding` and
 *   `resolve_content_scan_finding` actions.
 *
 * Used through `useAdminPermissions().can(...)`. Since issue #170 the
 * codenames themselves are not literals here anymore — this map is a
 * family-shaped view over the verified {@link ADMIN_PERMISSIONS} entries,
 * so every seam resolves through one composable.
 */
export interface RuleFamilyPermissions {
  view: string
  add: string
  change: string
  remove: string
}

export const CONTENT_SECURITY_PERMISSIONS: {
  rules: Record<ContentSecurityRuleFamily, RuleFamilyPermissions>
  runContentScan: string
  reviewContentScanFinding: string
  resolveContentScanFinding: string
} = {
  rules: {
    keyword: {
      view: ADMIN_PERMISSIONS.viewKeywordRule,
      add: ADMIN_PERMISSIONS.addKeywordRule,
      change: ADMIN_PERMISSIONS.changeKeywordRule,
      remove: ADMIN_PERMISSIONS.deleteKeywordRule
    },
    domain: {
      view: ADMIN_PERMISSIONS.viewDomainRule,
      add: ADMIN_PERMISSIONS.addDomainRule,
      change: ADMIN_PERMISSIONS.changeDomainRule,
      remove: ADMIN_PERMISSIONS.deleteDomainRule
    },
    'hidden-content': {
      view: ADMIN_PERMISSIONS.viewHiddenContentRule,
      add: ADMIN_PERMISSIONS.addHiddenContentRule,
      change: ADMIN_PERMISSIONS.changeHiddenContentRule,
      remove: ADMIN_PERMISSIONS.deleteHiddenContentRule
    },
    obfuscation: {
      view: ADMIN_PERMISSIONS.viewObfuscationRule,
      add: ADMIN_PERMISSIONS.addObfuscationRule,
      change: ADMIN_PERMISSIONS.changeObfuscationRule,
      remove: ADMIN_PERMISSIONS.deleteObfuscationRule
    },
    redirect: {
      view: ADMIN_PERMISSIONS.viewRedirectRule,
      add: ADMIN_PERMISSIONS.addRedirectRule,
      change: ADMIN_PERMISSIONS.changeRedirectRule,
      remove: ADMIN_PERMISSIONS.deleteRedirectRule
    },
    'html-tag': {
      view: ADMIN_PERMISSIONS.viewHtmlTagRule,
      add: ADMIN_PERMISSIONS.addHtmlTagRule,
      change: ADMIN_PERMISSIONS.changeHtmlTagRule,
      remove: ADMIN_PERMISSIONS.deleteHtmlTagRule
    },
    'html-attribute': {
      view: ADMIN_PERMISSIONS.viewHtmlAttributeRule,
      add: ADMIN_PERMISSIONS.addHtmlAttributeRule,
      change: ADMIN_PERMISSIONS.changeHtmlAttributeRule,
      remove: ADMIN_PERMISSIONS.deleteHtmlAttributeRule
    }
  },
  runContentScan: ADMIN_PERMISSIONS.runContentScan,
  reviewContentScanFinding: ADMIN_PERMISSIONS.reviewContentScanFinding,
  resolveContentScanFinding: ADMIN_PERMISSIONS.resolveContentScanFinding
}
