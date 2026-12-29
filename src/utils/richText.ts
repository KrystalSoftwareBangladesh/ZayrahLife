/**
 * Staff-content rendering policy (issue #130).
 *
 * Staff-authored rich text (blog post bodies, CMS rich-text blocks) is never
 * executed as HTML in the storefront: there is no `v-html` on the content
 * pipeline. Every surface renders it as structured plain text through this
 * helper — block boundaries become line breaks, list items become bullets,
 * every tag is dropped and entities are decoded — and the result is written
 * with Vue text interpolation (auto-escaped). Even a malformed or hostile
 * payload therefore degrades to literal text, never markup.
 */

/** Tags whose boundaries become line breaks in the plain-text rendering. */
const BLOCK_TAG = /<\/?(?:address|article|aside|blockquote|dd|div|dl|dt|figure|figcaption|footer|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tbody|td|tfoot|th|thead|tr|ul)\b[^>]*>/gi

/** Block tags that also carry a bullet when they open a list item. */
const LIST_ITEM_OPEN = /<li\b[^>]*>/gi
const LIST_ITEM_CLOSE = /<\/li>/gi

const LINE_BREAK = /<br\s*\/?>/gi

/** Minimal entity table for the plain-text rendering (the result is escaped again on display). */
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  bull: '\u2022',
  middot: '\u00b7',
  laquo: '\u00ab',
  raquo: '\u00bb',
  deg: '\u00b0',
  times: '\u00d7',
  divide: '\u00f7'
}

function codePointOf(code: number): string {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return ''
  return String.fromCodePoint(code)
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z]+));/g,
    (match, hex: string | undefined, dec: string | undefined, name: string | undefined) => {
      if (dec) return codePointOf(Number(dec))
      if (hex) return codePointOf(parseInt(hex, 16))
      return NAMED_ENTITIES[(name ?? '').toLowerCase()] ?? match
    }
  )
}

/**
 * Converts a staff-authored HTML string to structured plain text: tags are
 * stripped, entities decoded, and block boundaries preserved as line breaks
 * (list items get a bullet). The output is meant for text interpolation — it
 * is never markup.
 */
export function htmlToPlainText(html: string): string {
  if (!html) return ''

  const text = html
    .replace(/\r\n?/g, '\n')
    .replace(LINE_BREAK, '\n')
    .replace(LIST_ITEM_OPEN, '\n\u2022 ')
    .replace(LIST_ITEM_CLOSE, '')
    .replace(BLOCK_TAG, '\n')
    .replace(/<[^>]*>/g, '')

  return decodeEntities(text)
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
