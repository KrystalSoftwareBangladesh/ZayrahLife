import type { ContentSecurityRuleFamily } from '@/api/types'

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
 * Used through `useAdminPermissions().can(...)`; kept local to this
 * feature so the shared `ADMIN_PERMISSIONS` map stays owned elsewhere.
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
      view: 'content_security_api.view_keywordrule',
      add: 'content_security_api.add_keywordrule',
      change: 'content_security_api.change_keywordrule',
      remove: 'content_security_api.delete_keywordrule'
    },
    domain: {
      view: 'content_security_api.view_domainrule',
      add: 'content_security_api.add_domainrule',
      change: 'content_security_api.change_domainrule',
      remove: 'content_security_api.delete_domainrule'
    },
    'hidden-content': {
      view: 'content_security_api.view_hiddencontentrule',
      add: 'content_security_api.add_hiddencontentrule',
      change: 'content_security_api.change_hiddencontentrule',
      remove: 'content_security_api.delete_hiddencontentrule'
    },
    obfuscation: {
      view: 'content_security_api.view_obfuscationrule',
      add: 'content_security_api.add_obfuscationrule',
      change: 'content_security_api.change_obfuscationrule',
      remove: 'content_security_api.delete_obfuscationrule'
    },
    redirect: {
      view: 'content_security_api.view_redirectrule',
      add: 'content_security_api.add_redirectrule',
      change: 'content_security_api.change_redirectrule',
      remove: 'content_security_api.delete_redirectrule'
    },
    'html-tag': {
      view: 'content_security_api.view_htmltagrule',
      add: 'content_security_api.add_htmltagrule',
      change: 'content_security_api.change_htmltagrule',
      remove: 'content_security_api.delete_htmltagrule'
    },
    'html-attribute': {
      view: 'content_security_api.view_htmlattributerule',
      add: 'content_security_api.add_htmlattributerule',
      change: 'content_security_api.change_htmlattributerule',
      remove: 'content_security_api.delete_htmlattributerule'
    }
  },
  runContentScan: 'content_security_api.run_content_scan',
  reviewContentScanFinding: 'content_security_api.review_content_scan_finding',
  resolveContentScanFinding: 'content_security_api.resolve_content_scan_finding'
}
