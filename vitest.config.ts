import { defineConfig, mergeConfig } from 'vitest/config'
import type { UserConfig } from 'vite'
import viteConfig from './vite.config'

/**
 * Test harness config. Merges `vite.config.ts` so the `@/` alias (and the Vue
 * plugin) stay aligned with the app build. Tests live in `tests/` and run
 * offline: every network-facing API module is mocked per spec file.
 */
export default mergeConfig(
  viteConfig as UserConfig,
  defineConfig({
    test: {
      environment: 'happy-dom',
      include: ['tests/**/*.spec.ts'],
      // Hard isolation between tests: no leaked mock state.
      mockReset: true,
      restoreMocks: true
    }
  })
)
