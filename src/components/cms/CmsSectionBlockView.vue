<script setup lang="ts">
import { computed } from 'vue'

/**
 * Renders one CMS section block (`{ type, value }`). Block values are
 * free-form (Wagtail-style), so the view reads them defensively: it picks
 * the well-known text/image/link fields per block and falls back to a
 * compact field dump for shapes it does not know.
 */
interface BlockLike {
  type?: unknown
  value?: unknown
}

const props = defineProps<{ block: BlockLike }>()

function stringOf(input: unknown): string {
  return typeof input === 'string' || typeof input === 'number' ? String(input) : ''
}

function pick(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const text = stringOf(record[key])
    if (text) return text
  }
  return ''
}

function isUrl(text: string): boolean {
  return text.startsWith('/') || text.startsWith('http://') || text.startsWith('https://')
}

function imageOf(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const candidate = record[key]
    const direct = stringOf(candidate)
    if (direct && isUrl(direct)) return direct
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      const nested = candidate as Record<string, unknown>
      const url = pick(nested, 'url', 'src', 'original', 'full', 'large', 'medium', 'small')
      if (url) return url
    }
  }
  return ''
}

function objectsOf(list: unknown[]): Array<Record<string, unknown>> {
  return list.filter(
    (entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object' && !Array.isArray(entry)
  )
}

const type = computed(() => (typeof props.block?.type === 'string' ? props.block.type : 'unknown'))

const value = computed<Record<string, unknown>>(() => {
  const raw = props.block?.value
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
})

/** The block's list payload (`items`, `slides`, `columns`, …) when it has one. */
const items = computed<Array<Record<string, unknown>>>(() => {
  const raw = props.block?.value
  if (Array.isArray(raw)) return objectsOf(raw)
  for (const entry of Object.values(value.value)) {
    if (Array.isArray(entry)) return objectsOf(entry)
  }
  return []
})

const heading = computed(() => pick(value.value, 'heading', 'title', 'headline', 'name', 'label'))
const subheading = computed(() => pick(value.value, 'subheading', 'subtitle', 'tagline', 'eyebrow', 'caption'))
const body = computed(() => pick(value.value, 'body', 'text', 'content', 'description', 'rich_text', 'html', 'summary', 'quote'))
const image = computed(() => imageOf(value.value, 'image', 'photo', 'thumbnail', 'background_image', 'background', 'logo', 'icon'))
const ctaLabel = computed(() => pick(value.value, 'button_text', 'cta_text', 'cta_label', 'link_text', 'link_label'))
const ctaUrl = computed(() => pick(value.value, 'button_link', 'cta_url', 'link_url', 'link', 'url', 'href'))
const ctaTarget = computed(() => (ctaUrl.value && isUrl(ctaUrl.value) ? ctaUrl.value : ''))
const ctaNewTab = computed(() => value.value.open_in_new_tab === true)

/** Rich text arrives as staff-authored HTML; it is rendered as plain text (tags stripped) — no `v-html`. */
const isRichText = computed(() => /rich|html|wysiwyg/.test(type.value))

/** Minimal HTML entity decoding for the plain-text rendering (no `v-html`). */
const AMPERSAND = String.fromCharCode(38)
const RICH_ENTITIES: Record<string, string> = {
  [AMPERSAND + '#160;']: ' ',
  [AMPERSAND + 'nbsp;']: ' ',
  [AMPERSAND + 'amp;']: AMPERSAND,
  [AMPERSAND + 'lt;']: '<',
  [AMPERSAND + 'gt;']: '>',
  [AMPERSAND + 'quot;']: '"',
  [AMPERSAND + '#39;']: "'"
}

function stripTags(html: string): string {
  const withoutTags = html.replace(/<[^>]*>/g, ' ')
  const withoutEntities = Object.entries(RICH_ENTITIES).reduce(
    (text, [entity, char]) => text.split(entity).join(char),
    withoutTags
  )
  return withoutEntities.replace(/\s+/g, ' ').trim()
}

const bodyText = computed(() => (isRichText.value ? stripTags(body.value) : body.value))

/** Only for shapes none of whose fields we know. */
const showFieldDump = computed(
  () => !heading.value && !subheading.value && !body.value && !image.value && !ctaUrl.value && items.value.length === 0
)

const fieldRows = computed<Array<{ key: string; value: string }>>(() =>
  Object.entries(value.value)
    .map(([key, entry]) => ({ key, value: stringOf(entry) }))
    .filter(row => row.value)
)

const itemTitle = (item: Record<string, unknown>): string =>
  pick(item, 'heading', 'title', 'name', 'label', 'question', 'author', 'stat', 'value')
const itemBody = (item: Record<string, unknown>): string =>
  pick(item, 'body', 'text', 'content', 'description', 'answer', 'quote', 'role', 'caption')
</script>

<template>
  <div class="cms-block">
    <img
      v-if="image"
      :src="image"
      :alt="heading || 'Content image'"
      class="w-full h-auto rounded-lg object-cover"
    />

    <h2 v-if="heading" class="text-2xl font-bold text-gray-900">
      {{ heading }}
    </h2>

    <p v-if="subheading" class="text-lg text-gray-600">
      {{ subheading }}
    </p>

    <p v-if="bodyText" class="text-gray-700 leading-relaxed whitespace-pre-line">
      {{ bodyText }}
    </p>

    <a
      v-if="ctaTarget"
      :href="ctaTarget"
      :target="ctaNewTab ? '_blank' : undefined"
      :rel="ctaNewTab ? 'noopener' : undefined"
      class="inline-block px-5 py-2.5 bg-primary-700 text-white font-medium rounded-lg hover:bg-primary-800 transition-colors"
    >
      {{ ctaLabel || ctaUrl }}
    </a>

    <ul v-if="items.length > 0" class="space-y-4">
      <li v-for="(item, index) in items" :key="index" class="flex gap-4 items-start">
        <img
          v-if="imageOf(item, 'image', 'photo', 'thumbnail', 'icon', 'logo')"
          :src="imageOf(item, 'image', 'photo', 'thumbnail', 'icon', 'logo')"
          :alt="itemTitle(item) || 'Item image'"
          class="w-20 h-20 rounded object-cover flex-shrink-0"
        />
        <div>
          <p v-if="itemTitle(item)" class="font-semibold text-gray-900">{{ itemTitle(item) }}</p>
          <p v-if="itemBody(item)" class="text-gray-600 whitespace-pre-line">{{ itemBody(item) }}</p>
        </div>
      </li>
    </ul>

    <dl v-if="showFieldDump && fieldRows.length > 0" class="text-sm text-gray-600 space-y-1">
      <div v-for="row in fieldRows" :key="row.key" class="flex gap-2">
        <dt class="font-medium text-gray-500">{{ row.key }}:</dt>
        <dd class="text-gray-700">{{ row.value }}</dd>
      </div>
    </dl>
    <p v-if="showFieldDump && fieldRows.length === 0" class="text-sm text-gray-400">
      Unsupported section block ({{ type }}).
    </p>
  </div>
</template>

<style scoped>
.cms-block > * + * {
  margin-top: 0.75rem;
}
</style>
