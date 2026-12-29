<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
// ── CMS navigation wiring (issue #110) ───────────────────────────
import CmsNavList from '@/components/cms/CmsNavList.vue'
import { useCmsStore } from '@/stores/cms'
import { withShellLinks } from '@/utils/navLinks'
// ── Company info storefront (issue #159) ─────────────────────────
import { companySettingsApi } from '@/api/companySettings'
import { organizationJsonLd, setJsonLd, webSiteJsonLd } from '@/utils/seo'
// ── Public live-campaigns strip (issue #188) ────────────────────
import CampaignLiveStrip from '@/components/campaign/CampaignLiveStrip.vue'

const cmsStore = useCmsStore()
/** CMS footer menu; empty means "keep the current static links". The blog and
 *  the wishlist stay discoverable in either case (issue #130). */
const footerLinks = computed(() => withShellLinks(cmsStore.navigation('footer')))

onMounted(() => {
  void cmsStore.fetchNavigation('footer')
})
// ── End CMS navigation wiring (issue #110) ───────────────────────

// ── Company info storefront (issue #159) ─────────────────────────
//
// Company data comes from the public `GET /api/v1/company-settings/public/`
// (name, website, logo only — the route never exposes address, contact or
// tax, which stay staff-only on `/api/v1/company-settings/`). When the call
// fails the static fallback below renders, so the footer never breaks.
//
// Newsletter signup is PARKED with evidence, no form is rendered: the API
// has no public join surface. Probed (2026-12-29, anonymous, read-only):
// `/api/v1/email/subscribe/`, `/api/v1/newsletter/`,
// `/api/v1/newsletter/subscribe/`, `/api/v1/email/contacts/`,
// `/api/v1/subscribers/`, `/api/v1/email-subscribers/`,
// `/api/v1/email/contacts/join/`, `/api/v1/email/newsletter/` all 404;
// `/api/v1/email-contact-lists/` answers 401 (staff-only import). The only
// public email surface is the *unsubscribe* flow (`/unsubscribe`). Revisit
// when a public subscribe/join route exists.

const FALLBACK_COMPANY = {
  name: 'ZayrahLife',
  website: '',
  logoUrl: '/logo.png'
}

const company = ref(null)

const companyName = computed(() => company.value?.name?.trim() || FALLBACK_COMPANY.name)
const companyWebsite = computed(() => company.value?.website?.trim() || FALLBACK_COMPANY.website)
const companyLogo = computed(() => company.value?.logo_url || FALLBACK_COMPANY.logoUrl)

const absoluteUrl = (path) =>
  path.startsWith('http') ? path : `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`

/** Organization + WebSite JSON-LD for every storefront page (issue #155). */
const applyCompanySeo = () => {
  setJsonLd('organization', organizationJsonLd({
    name: companyName.value,
    url: companyWebsite.value || window.location.origin,
    logoUrl: absoluteUrl(companyLogo.value)
  }))
  setJsonLd('website', webSiteJsonLd({
    name: companyName.value,
    url: window.location.origin,
    searchUrlTemplate: `${window.location.origin}/products?search={search_term_string}`
  }))
}

onMounted(() => {
  void companySettingsApi
    .getPublic()
    .then(settings => {
      company.value = settings
    })
    .catch(() => {
      // Static fallback stays; the JSON-LD below still renders.
    })
    .finally(applyCompanySeo)
})

onBeforeUnmount(() => {
  setJsonLd('organization', null)
  setJsonLd('website', null)
})
// ── End company info storefront (issue #159) ─────────────────────
</script>

<template>
  <footer class="bg-primary-900 text-gray-300">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div class="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div class="col-span-1 md:col-span-2">
          <!-- Company data from the public company settings (issue #159);
               the static fallback renders until it loads or on failure. -->
          <!-- The uploaded logo has unknown intrinsic ratio, so no width/height
               attrs here (issue #179): a wrong ratio hint would shift worse than
               the auto width does. The footer slot keeps a fixed height. -->
          <img :src="companyLogo" :alt="companyName" loading="lazy" decoding="async" class="h-16 w-auto mb-4" />
          <p class="text-gold-400 font-semibold mb-2">{{ companyName }}</p>
          <p class="text-primary-300 mb-4 max-w-md">
            Your one-stop destination for quality products. We bring you the best selection at competitive prices.
          </p>
          <a
            v-if="companyWebsite"
            :href="companyWebsite"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary-300 hover:text-gold-400 transition-colors break-all"
          >
            {{ companyWebsite.replace(/^https?:\/\//, '') }}
          </a>
          <!-- Address and contact links are not part of the public payload
               (see the probe notes above) and stay on the static fallback. -->
        </div>
        
        <div>
          <h4 class="text-gold-400 font-semibold mb-4">Quick Links</h4>
          <!-- ── CMS navigation wiring (issue #110) ─────────────── -->
          <CmsNavList
            v-if="footerLinks.length > 0"
            :nodes="footerLinks"
            list-class="space-y-2"
            link-class="hover:text-gold-400 transition-colors"
          />
          <!-- ── End CMS navigation wiring (issue #110) ─────────── -->
          <ul v-else class="space-y-2">
            <li>
              <RouterLink to="/" class="hover:text-gold-400 transition-colors">Home</RouterLink>
            </li>
            <li>
              <RouterLink to="/products" class="hover:text-gold-400 transition-colors">Products</RouterLink>
            </li>
            <li>
              <RouterLink to="/blog" class="hover:text-gold-400 transition-colors">Blog</RouterLink>
            </li>
            <li>
              <RouterLink to="/wishlist" class="hover:text-gold-400 transition-colors">Wishlist</RouterLink>
            </li>
            <li>
              <RouterLink to="/cart" class="hover:text-gold-400 transition-colors">Cart</RouterLink>
            </li>
            <li>
              <RouterLink to="/track-order" class="hover:text-gold-400 transition-colors">Track Order</RouterLink>
            </li>
          </ul>
        </div>
        
        <div>
          <h4 class="text-gold-400 font-semibold mb-4">Account</h4>
          <ul class="space-y-2">
            <li>
              <RouterLink to="/login" class="hover:text-gold-400 transition-colors">Login</RouterLink>
            </li>
            <li>
              <RouterLink to="/register" class="hover:text-gold-400 transition-colors">Register</RouterLink>
            </li>
            <li>
              <RouterLink to="/orders" class="hover:text-gold-400 transition-colors">My Orders</RouterLink>
            </li>
          </ul>
        </div>
      </div>
      
      <!-- ── Public live-campaigns strip (issue #188) ─────────── -->
      <CampaignLiveStrip />

      <div class="border-t border-primary-800 mt-8 pt-8 text-center text-primary-400">
        <p>&copy; {{ new Date().getFullYear() }} {{ companyName }}. All rights reserved.</p>
      </div>
    </div>
  </footer>
</template>
