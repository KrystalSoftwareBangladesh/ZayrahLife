import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { SitemapUrlsResponse } from './src/api/types'
import { buildSitemapXml, sitemapPayloadToEntries } from './src/utils/sitemap'

const API_BASE_URL = process.env.VITE_API_BASE_URL || 'https://apizayrahlife.rkshaon.info'
const SITE_URL = process.env.VITE_SITE_URL || 'https://zayrahlife.rkshaon.info'

/**
 * Writes `sitemap.xml` into the build output at the end of `vite build`
 * (issue #155). The app is a plain Vite SPA with no server to answer
 * `/sitemap.xml` on request, so the build step is the only place the
 * file can be produced; it reads the public
 * `GET /api/v1/seo/sitemap-urls/` payload. An unreachable API (offline
 * build) degrades to a warning and no file — builds never fail on it.
 *
 * `VITE_SITE_URL` sets the origin absolute sitemap URLs are built from;
 * it falls back to the production storefront domain.
 */
function sitemapPlugin(): Plugin {
  let outDir = 'dist'

  return {
    name: 'zayrah-sitemap',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    async closeBundle() {
      const label = '[zayrah-sitemap]'
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/seo/sitemap-urls/`)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const payload = (await response.json()) as SitemapUrlsResponse
        const xml = buildSitemapXml(sitemapPayloadToEntries(payload, SITE_URL))

        const target = resolve(outDir)
        mkdirSync(target, { recursive: true })
        writeFileSync(join(target, 'sitemap.xml'), xml, 'utf8')
        console.log(`${label} wrote ${join(target, 'sitemap.xml')}`)
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.warn(`${label} sitemap skipped (${message}); re-run the build with the API reachable`)
      }
    }
  }
}

export default defineConfig({
  plugins: [vue(), sitemapPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5000,
    strictPort: true,
    allowedHosts: true
  }
})
