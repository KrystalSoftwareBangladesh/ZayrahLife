import { formatDateTime as formatDateTimeValue } from '@/utils/format'
import type {
  ContentScanDetector,
  ContentScanStatus,
  ContentFindingReviewStatus,
  ContentSecurityRuleCategory,
  ContentSecurityRuleFamily,
  ContentSecurityRuleSeverity,
  DetectionRuleSummary
} from '@/api/types'

/** Select options for the shared rule fields. */
export const RULE_CATEGORY_OPTIONS: Array<{ value: ContentSecurityRuleCategory; label: string }> = [
  { value: 'GAMBLING', label: 'Gambling' },
  { value: 'ADULT', label: 'Adult' },
  { value: 'DRUG', label: 'Drug' },
  { value: 'MALWARE', label: 'Malware' },
  { value: 'SCAM', label: 'Scam' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'PHISHING', label: 'Phishing' },
  { value: 'REDIRECT', label: 'Redirect' },
  { value: 'INJECTION', label: 'Injection' },
  { value: 'OBFUSCATION', label: 'Obfuscation' },
  { value: 'HIDDEN_CONTENT', label: 'Hidden Content' }
]

export const RULE_SEVERITY_OPTIONS: Array<{ value: ContentSecurityRuleSeverity; label: string }> = [
  { value: 'INFO', label: 'Info' },
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' }
]

export const KEYWORD_MATCH_TYPE_OPTIONS = [
  { value: 'WORD', label: 'Whole Word' },
  { value: 'SUBSTRING', label: 'Substring' }
] as const

export const DOMAIN_MATCH_TYPE_OPTIONS = [
  { value: 'SUBDOMAIN', label: 'Domain And Subdomains' },
  { value: 'EXACT', label: 'Exact Domain' }
] as const

export const HTML_ATTRIBUTE_PATTERN_TYPE_OPTIONS = [
  { value: 'ATTRIBUTE', label: 'HTML Attribute' },
  { value: 'SCHEME', label: 'URL Or Script Scheme' }
] as const

export const REDIRECT_MECHANISM_TYPE_OPTIONS = [
  { value: 'JAVASCRIPT', label: 'JavaScript Redirect' },
  { value: 'META_REFRESH', label: 'HTML Meta Refresh' }
] as const

export const OBFUSCATION_INDICATOR_OPTIONS = [
  { value: 'HTML_ENTITY', label: 'HTML Entity Encoded Markup' },
  { value: 'PERCENT_ENCODING', label: 'Percent Encoded Markup' },
  { value: 'JS_ESCAPE', label: 'JavaScript Escape Sequence' },
  { value: 'BASE64', label: 'Base64 Like Payload' }
] as const

export const CONTENT_SCAN_TYPE_OPTIONS = [
  { value: 'OBJECT', label: 'Single Object' },
  { value: 'CONTENT_TYPE', label: 'Entire Content Type' },
  { value: 'ALL', label: 'All Supported Content Types' }
] as const

export const CONTENT_SCAN_CONTENT_TYPE_OPTIONS = [
  { value: 'PRODUCT', label: 'Product' },
  { value: 'CATEGORY', label: 'Category' }
] as const

export const CONTENT_SCAN_STATUS_OPTIONS = [
  { value: 'CLEAN', label: 'Clean' },
  { value: 'LOW_RISK', label: 'Low Risk' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'HIGH_RISK', label: 'High Risk' },
  { value: 'CRITICAL', label: 'Critical' }
] as const

export const CONTENT_DETECTOR_OPTIONS = [
  { value: 'KEYWORD', label: 'Keyword' },
  { value: 'DOMAIN', label: 'Domain' },
  { value: 'HTML_TAG', label: 'Dangerous HTML Tag' },
  { value: 'HTML_ATTRIBUTE', label: 'Dangerous HTML Attribute' },
  { value: 'REDIRECT', label: 'Redirect Mechanism' },
  { value: 'HIDDEN_CONTENT', label: 'Hidden Content' },
  { value: 'OBFUSCATION', label: 'Obfuscation' }
] as const

export const FINDING_REVIEW_STATUS_OPTIONS: Array<{ value: ContentFindingReviewStatus; label: string }> = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'FALSE_POSITIVE', label: 'False Positive' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'RESOLVED', label: 'Resolved' }
]

/** Scannable fields per scan content type (`content_sources.py`). */
export const SCAN_FIELD_OPTIONS: Record<string, string[]> = {
  PRODUCT: ['description', 'short_description', 'specifications'],
  CATEGORY: ['description']
}

/** `GET /detection-rules/summary/` key for each rule family (tab badges). */
export const RULE_FAMILY_SUMMARY_KEY: Record<ContentSecurityRuleFamily, keyof DetectionRuleSummary> = {
  keyword: 'keyword_rules',
  domain: 'domain_rules',
  'hidden-content': 'hidden_content_rules',
  obfuscation: 'obfuscation_rules',
  redirect: 'redirect_rules',
  'html-tag': 'html_tag_rules',
  'html-attribute': 'html_attribute_rules'
}

/** One rendered column of a rule family's table (`key` = row field). */
export interface RuleColumn {
  key: string
  label: string
  width?: string
}

export interface RuleFamilyMeta {
  label: string
  singular: string
  /** Header of the family-specific value column. */
  valueColumn: string
  /** Placeholder of the family's main text input. */
  valuePlaceholder: string
  valueHint: string
  columns: RuleColumn[]
}

export const RULE_FAMILY_META: Record<ContentSecurityRuleFamily, RuleFamilyMeta> = {
  keyword: {
    label: 'Keywords',
    singular: 'keyword rule',
    valueColumn: 'Keyword',
    valuePlaceholder: 'e.g. casino',
    valueHint: 'The keyword is matched case insensitively.',
    columns: [
      { key: 'keyword', label: 'Keyword' },
      { key: 'match_type', label: 'Match Type', width: '130px' }
    ]
  },
  domain: {
    label: 'Domains',
    singular: 'domain rule',
    valueColumn: 'Domain',
    valuePlaceholder: 'e.g. example.com',
    valueHint: 'Enter a bare host, not a URL.',
    columns: [
      { key: 'domain', label: 'Domain' },
      { key: 'match_type', label: 'Match Type', width: '170px' }
    ]
  },
  'hidden-content': {
    label: 'Hidden Content',
    singular: 'hidden-content rule',
    valueColumn: 'Pattern',
    valuePlaceholder: 'e.g. display:none',
    valueHint: 'A CSS declaration such as display:none.',
    columns: [{ key: 'pattern', label: 'Pattern' }]
  },
  obfuscation: {
    label: 'Obfuscation',
    singular: 'obfuscation rule',
    valueColumn: 'Indicator',
    valuePlaceholder: '',
    valueHint: 'Base64 rules also take a minimum payload length.',
    columns: [{ key: 'indicator', label: 'Indicator' }]
  },
  redirect: {
    label: 'Redirects',
    singular: 'redirect rule',
    valueColumn: 'Mechanism',
    valuePlaceholder: 'e.g. window.location',
    valueHint: 'The redirect code fragment to look for.',
    columns: [
      { key: 'mechanism', label: 'Mechanism' },
      { key: 'mechanism_type', label: 'Type', width: '170px' }
    ]
  },
  'html-tag': {
    label: 'HTML Tags',
    singular: 'HTML tag rule',
    valueColumn: 'Tag',
    valuePlaceholder: 'e.g. script',
    valueHint: 'A plain tag name without angle brackets.',
    columns: [{ key: 'tag', label: 'Tag' }]
  },
  'html-attribute': {
    label: 'HTML Attributes',
    singular: 'HTML attribute rule',
    valueColumn: 'Pattern',
    valuePlaceholder: 'e.g. onerror',
    valueHint: 'The attribute name or URL/script scheme to look for.',
    columns: [
      { key: 'pattern', label: 'Pattern' },
      { key: 'pattern_type', label: 'Type', width: '170px' }
    ]
  }
}

/** Label of a `match_type` value, which differs per family. */
export function formatMatchType(family: ContentSecurityRuleFamily, value: string): string {
  if (family === 'domain') {
    return value === 'EXACT' ? 'Exact Domain' : 'Domain And Subdomains'
  }
  return value === 'WORD' ? 'Whole Word' : 'Substring'
}

/** Label of an option value from a `{ value, label }` list. */
export function optionLabel(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string
): string {
  return options.find(option => option.value === value)?.label ?? value
}

export function formatCategory(value: ContentSecurityRuleCategory): string {
  return optionLabel(RULE_CATEGORY_OPTIONS, value)
}

export function formatSeverity(value: ContentSecurityRuleSeverity): string {
  return optionLabel(RULE_SEVERITY_OPTIONS, value)
}

/** Chip colours for a rule severity (not a workflow status). */
export function severityClasses(severity: ContentSecurityRuleSeverity): string {
  const map: Record<ContentSecurityRuleSeverity, string> = {
    INFO: 'bg-slate-100 text-slate-700',
    LOW: 'bg-blue-100 text-blue-800',
    MEDIUM: 'bg-yellow-100 text-yellow-800',
    HIGH: 'bg-orange-100 text-orange-800',
    CRITICAL: 'bg-red-100 text-red-800'
  }
  return map[severity] ?? 'bg-gray-100 text-gray-800'
}

/** Chip colours for a scan result status. */
export function scanStatusClasses(status: ContentScanStatus): string {
  const map: Record<ContentScanStatus, string> = {
    CLEAN: 'bg-green-100 text-green-800',
    LOW_RISK: 'bg-blue-100 text-blue-800',
    REVIEW: 'bg-yellow-100 text-yellow-800',
    HIGH_RISK: 'bg-orange-100 text-orange-800',
    CRITICAL: 'bg-red-100 text-red-800'
  }
  return map[status] ?? 'bg-gray-100 text-gray-800'
}

/** Chip colours for a detector type. */
export function detectorLabel(detector: ContentScanDetector): string {
  const match = CONTENT_DETECTOR_OPTIONS.find(option => option.value === detector)
  return match?.label ?? detector
}

/** `short_description` style field names rendered as Short Description. */
export function humanizeFieldName(field: string): string {
  return field
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/** Locale date+time for `scanned_at` / `created_at` style timestamps. */
export function formatDateTime(value: string | null | undefined): string {
  return value ? formatDateTimeValue(value) : '-'
}
