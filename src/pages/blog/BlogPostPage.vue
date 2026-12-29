<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useBlogStore } from '@/stores/blog'
import { formatDate } from '@/utils/format'
import { applyPageSeo, resetPageSeo } from '@/pages/blog/pageSeo'
import { htmlToPlainText } from '@/utils/richText'
import BaseButton from '@/components/common/BaseButton.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import BlogPostCard from '@/components/blog/BlogPostCard.vue'
import BlogSidebar from '@/components/blog/BlogSidebar.vue'

const route = useRoute()
const blogStore = useBlogStore()

function slugParam(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw : ''
}

const slug = computed(() => slugParam(route.params.slug))
const post = computed(() => blogStore.post)
const publishedDate = computed(() => {
  const value = post.value?.published_at || post.value?.created_at
  return formatDate(value)
})
// The body is stored as staff-authored HTML; per the storefront rendering
// policy it is shown as structured plain text, never executed as markup.
const bodyText = computed(() => (post.value ? htmlToPlainText(post.value.content) : ''))

const loadPostAndRelated = async (value: string) => {
  await blogStore.loadPost(value)
  await blogStore.loadRelated()
}

onMounted(() => {
  void blogStore.loadSidebar()
  if (slug.value) void loadPostAndRelated(slug.value)
  else blogStore.resetDetail()
})

watch(slug, (next) => {
  if (next) {
    void loadPostAndRelated(next)
  } else {
    blogStore.resetDetail()
  }
})

// Head tags come from the post's own SEO fields, with the title/summary as
// the fallback; the util replaces the tags of the previously rendered page.
watch(
  [post, () => blogStore.notFound],
  ([value, missing]) => {
    if (value) {
      applyPageSeo({
        title: value.seo_title || `${value.title} | ZayrahLife`,
        description: value.seo_description || value.summary,
        image: value.featured_image,
        type: 'article',
        noindex: value.seo_noindex,
        nofollow: value.seo_nofollow
      })
    } else if (missing) {
      applyPageSeo({
        title: 'Post Not Found | ZayrahLife',
        description: 'This blog post does not exist or is not published.'
      })
    }
  },
  { immediate: true }
)

onBeforeUnmount(resetPageSeo)
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div class="flex flex-col lg:flex-row gap-8">
      <main class="flex-1 min-w-0">
        <!-- Unknown, unpublished or deleted slug. -->
        <div v-if="blogStore.notFound" class="text-center py-16">
          <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-gray-100 mb-4">
            <svg class="h-6 w-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <h1 class="text-2xl font-bold text-gray-900 mb-2">Post Not Found</h1>
          <p class="text-gray-500 mb-6">
            This blog post does not exist or is not published.
          </p>
          <RouterLink :to="{ name: 'blog' }">
            <BaseButton variant="outline">Back to the Blog</BaseButton>
          </RouterLink>
        </div>

        <div v-else-if="blogStore.detailLoading" class="text-center py-16">
          <p class="text-gray-500">Loading post…</p>
        </div>

        <ErrorState
          v-else-if="blogStore.detailError"
          class="max-w-xl mx-auto"
          :message="blogStore.detailError"
          @retry="blogStore.loadPost(slug)"
        />

        <article v-else-if="post">
          <div
            v-if="post.categories.length"
            class="flex flex-wrap gap-2 mb-4"
          >
            <RouterLink
              v-for="category in post.categories"
              :key="category.id"
              :to="{ name: 'blog', query: { category: category.slug } }"
              class="text-xs font-medium text-primary-700 bg-primary-50 px-2.5 py-1 rounded-full hover:bg-primary-100"
            >
              {{ category.name }}
            </RouterLink>
          </div>

          <h1 class="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">{{ post.title }}</h1>

          <div class="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-8">
            <span v-if="publishedDate">{{ publishedDate }}</span>
            <span v-if="post.created_by">By {{ post.created_by }}</span>
            <span v-if="post.view_count > 0">{{ post.view_count }} view{{ post.view_count === 1 ? '' : 's' }}</span>
          </div>

          <!-- issue #179: the featured image leads the post, so it loads
               eagerly; a fixed 16/9 slot keeps it from shifting the layout
               while the (dimension-less) upload resolves. -->
          <img
            v-if="post.featured_image"
            :src="post.featured_image"
            :alt="post.featured_image_alt_text || post.title"
            loading="eager"
            fetchpriority="high"
            decoding="async"
            class="w-full aspect-[16/9] rounded-xl mb-8 object-cover max-h-[420px]"
          />

          <!-- Rendering policy (issue #130): staff HTML renders as escaped
               plain text with block structure kept as line breaks. -->
          <div class="blog-content text-gray-700">{{ bodyText }}</div>

          <div v-if="blogStore.postTags.length" class="flex flex-wrap items-center gap-2 mt-10 pt-6 border-t border-gray-200">
            <span class="text-sm font-medium text-gray-500">Tags</span>
            <RouterLink
              v-for="tag in blogStore.postTags"
              :key="tag.id"
              :to="{ name: 'blog', query: { tag: tag.slug } }"
              class="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full hover:bg-primary-50 hover:text-primary-700"
            >
              #{{ tag.name }}
            </RouterLink>
          </div>
        </article>

        <!-- Related posts: same category or shared tags, recent posts otherwise. -->
        <section v-if="blogStore.related.length > 0" class="mt-12">
          <h2 class="text-2xl font-bold text-gray-900 mb-6">Related Posts</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <BlogPostCard
              v-for="relatedPost in blogStore.related"
              :key="relatedPost.id"
              :post="relatedPost"
            />
          </div>
        </section>
      </main>

      <div class="lg:w-72 flex-shrink-0">
        <BlogSidebar
          :categories="blogStore.categories"
          :tags="blogStore.tags"
          :recent="blogStore.recent"
          :most-viewed="blogStore.mostViewed"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Structured plain-text body: paragraphs are separated by line breaks. */
.blog-content {
  white-space: pre-line;
  line-height: 1.75;
}
</style>
