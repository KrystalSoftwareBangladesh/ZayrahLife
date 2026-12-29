<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { useAuthStore } from '@/stores/auth'
import { useWishlistStore } from '@/stores/wishlist'
import { useCmsStore } from '@/stores/cms'
import { withShellLinks } from '@/utils/navLinks'
import CmsNavList from '@/components/cms/CmsNavList.vue'
import ThemeToggle from '@/components/common/ThemeToggle.vue'
// ── Search & discovery (issue #157) ─────────────────────────────
import SearchBar from '@/components/search/SearchBar.vue'
// ── End search & discovery (issue #157) ─────────────────────────

const cartStore = useCartStore()
const authStore = useAuthStore()
// ── Wishlist header badge (issue #134) ──────────────────────────
const wishlistStore = useWishlistStore()
const wishlistCount = computed(() => (authStore.isAuthenticated ? wishlistStore.items.length : 0))
// ── End wishlist header badge ───────────────────────────────────
// ── CMS navigation wiring (issue #110) ───────────────────────────
const cmsStore = useCmsStore()
/** CMS header menu; empty means "keep the current static links". The blog and
 *  the wishlist stay discoverable in either case (issue #130). */
const headerLinks = computed(() => withShellLinks(cmsStore.navigation('header')))
// ── End CMS navigation wiring (issue #110) ───────────────────────

const mobileMenuOpen = ref(false)
const isScrolled = ref(false)

const cartCount = computed(() => cartStore.itemCount)
const isLoggedIn = computed(() => authStore.isAuthenticated)
const userName = computed(() => authStore.user?.name || '')

const headerClasses = computed(() => [
  'sticky top-0 z-40 transition-all duration-500 ease-out',
  isScrolled.value
    ? 'bg-white/95 backdrop-blur-md shadow-lg border-b border-white/20'
    : 'bg-white shadow-sm'
])

const desktopNavClasses = computed(() => [
  'hidden md:flex items-center gap-8 transition-all duration-500 ease-out',
  isScrolled.value ? 'gap-6' : 'gap-8'
])

const headerInnerClasses = computed(() => [
  'flex items-center justify-between transition-all duration-500 ease-out',
  isScrolled.value ? 'h-14' : 'h-16'
])

const logoClasses = computed(() => [
  'w-auto transition-all duration-500 ease-out',
  isScrolled.value ? 'h-10' : 'h-12'
])

const toggleMobileMenu = () => {
  mobileMenuOpen.value = !mobileMenuOpen.value
}

const closeMobileMenu = () => {
  mobileMenuOpen.value = false
}

const logout = () => {
  authStore.logout()
  closeMobileMenu()
}

const handleScroll = () => {
  isScrolled.value = window.scrollY > 24
}

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
  // ── CMS navigation wiring (issue #110) ─────────────────────────
  void cmsStore.fetchNavigation('header')
  // ── End CMS navigation wiring (issue #110) ─────────────────────
  // ── Wishlist header badge (issue #134) ────────────────────────
  void wishlistStore.ensureLoaded()
  // ── End wishlist header badge ─────────────────────────────────
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <header :class="headerClasses">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div :class="headerInnerClasses">
        <RouterLink to="/" class="flex items-center gap-2" @click="closeMobileMenu">
          <img src="/logo.png" alt="ZayrahLife" width="500" height="500" loading="eager" decoding="async" :class="logoClasses" />
        </RouterLink>
        
        <nav :class="desktopNavClasses">
          <!-- ── CMS navigation wiring (issue #110) ─────────────── -->
          <CmsNavList
            v-if="headerLinks.length > 0"
            :nodes="headerLinks"
            list-class="flex items-center gap-8"
            link-class="nav-link text-gray-600 hover:text-primary-700 font-medium"
          />
          <!-- ── End CMS navigation wiring (issue #110) ─────────── -->
          <template v-else>
            <RouterLink
              to="/"
              class="nav-link text-gray-600 hover:text-primary-700 font-medium"
            >
              Home
            </RouterLink>
            <RouterLink
              to="/products"
              class="nav-link text-gray-600 hover:text-primary-700 font-medium"
            >
              Products
            </RouterLink>
            <RouterLink
              to="/blog"
              class="nav-link text-gray-600 hover:text-primary-700 font-medium"
            >
              Blog
            </RouterLink>
            <RouterLink
              to="/wishlist"
              class="nav-link text-gray-600 hover:text-primary-700 font-medium"
            >
              Wishlist
            </RouterLink>
          </template>
        </nav>
        
        <div class="flex items-center gap-4">
          <!-- ── Search & discovery (issue #157) ────────────────── -->
          <div class="hidden md:block w-52 lg:w-64">
            <SearchBar />
          </div>
          <!-- ── End search & discovery (issue #157) ───────────── -->
          <ThemeToggle />

          <!-- Wishlist heart + count badge (issue #134). -->
          <RouterLink
            to="/wishlist"
            class="nav-action relative p-2 text-gray-600 hover:text-primary-700"
            aria-label="Wishlist"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
              />
            </svg>
            <span
              v-if="wishlistCount > 0"
              class="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center text-xs font-bold text-white bg-gold-500 rounded-full"
            >
              {{ wishlistCount > 99 ? '99+' : wishlistCount }}
            </span>
          </RouterLink>

          <RouterLink
            to="/cart"
            class="nav-action relative p-2 text-gray-600 hover:text-primary-700"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <span
              v-if="cartCount > 0"
              class="absolute -top-1 -right-1 w-5 h-5 flex items-center justify-center text-xs font-bold text-white bg-gold-500 rounded-full"
            >
              {{ cartCount > 99 ? '99+' : cartCount }}
            </span>
          </RouterLink>
          
          <template v-if="isLoggedIn">
            <RouterLink
              to="/orders"
              class="nav-link hidden md:block text-gray-600 hover:text-primary-700 font-medium"
            >
              Orders
            </RouterLink>
            <RouterLink
              to="/profile"
              class="nav-action hidden md:flex items-center gap-2 text-gray-600 hover:text-primary-700"
            >
              <div class="w-8 h-8 rounded-full bg-gold-500 flex items-center justify-center text-primary-900 text-sm font-bold">
                {{ userName.charAt(0).toUpperCase() }}
              </div>
              <span class="text-sm font-medium">{{ userName }}</span>
            </RouterLink>
          </template>
          <template v-else>
            <RouterLink
              to="/login"
              class="nav-action hidden md:block px-4 py-2 text-primary-700 hover:text-primary-800 font-medium"
            >
              Login
            </RouterLink>
            <RouterLink
              to="/register"
              class="hidden md:block px-4 py-2 bg-primary-700 text-white rounded-lg hover:bg-primary-800 font-medium transition-all duration-300 hover:-translate-y-0.5"
            >
              Sign Up
            </RouterLink>
          </template>
          
          <button
            class="nav-action md:hidden p-2 text-gray-600"
            @click="toggleMobileMenu"
          >
            <svg v-if="!mobileMenuOpen" class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <svg v-else class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
    
    <Transition name="slide">
      <div v-if="mobileMenuOpen" class="md:hidden bg-white border-t">
        <div class="px-4 py-4 space-y-3">
          <!-- ── Search & discovery (issue #157) ────────────────── -->
          <SearchBar />
          <!-- ── End search & discovery (issue #157) ───────────── -->
          <!-- ── CMS navigation wiring (issue #110) ─────────────── -->
          <CmsNavList
            v-if="headerLinks.length > 0"
            :nodes="headerLinks"
            list-class="space-y-3"
            link-class="block py-2 text-gray-600 hover:text-primary-700"
          />
          <!-- ── End CMS navigation wiring (issue #110) ─────────── -->
          <template v-else>
            <RouterLink
              to="/"
              class="block py-2 text-gray-600 hover:text-primary-700"
              @click="closeMobileMenu"
            >
              Home
            </RouterLink>
            <RouterLink
              to="/products"
              class="block py-2 text-gray-600 hover:text-primary-700"
              @click="closeMobileMenu"
            >
              Products
            </RouterLink>
            <RouterLink
              to="/blog"
              class="block py-2 text-gray-600 hover:text-primary-700"
              @click="closeMobileMenu"
            >
              Blog
            </RouterLink>
            <RouterLink
              to="/wishlist"
              class="block py-2 text-gray-600 hover:text-primary-700"
              @click="closeMobileMenu"
            >
              Wishlist
            </RouterLink>
          </template>
          <template v-if="isLoggedIn">
            <RouterLink
              to="/profile"
              class="block py-2 text-gray-600 hover:text-primary-700"
              @click="closeMobileMenu"
            >
              My Profile
            </RouterLink>
            <RouterLink
              to="/orders"
              class="block py-2 text-gray-600 hover:text-primary-700"
              @click="closeMobileMenu"
            >
              My Orders
            </RouterLink>
            <button
              class="block py-2 text-red-600"
              @click="logout"
            >
              Logout
            </button>
          </template>
          <template v-else>
            <RouterLink
              to="/login"
              class="block py-2 text-primary-700"
              @click="closeMobileMenu"
            >
              Login
            </RouterLink>
            <RouterLink
              to="/register"
              class="block py-2 text-primary-700"
              @click="closeMobileMenu"
            >
              Sign Up
            </RouterLink>
          </template>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.nav-link,
.nav-action {
  transition:
    color 0.3s ease,
    transform 0.3s ease,
    opacity 0.3s ease;
}

.nav-link:hover,
.nav-action:hover {
  transform: translateY(-1px);
}

.slide-enter-active,
.slide-leave-active {
  transition: all 0.25s ease;
}

.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateY(-12px);
}
</style>
