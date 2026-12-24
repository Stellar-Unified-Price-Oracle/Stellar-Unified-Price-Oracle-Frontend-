import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfigFn from './vite.config'

// Vite 8's mergeConfig only accepts a resolved config object, not a UserConfigFn.
const viteConfig = viteConfigFn({ mode: 'test', command: 'serve' })

// vite.config.ts exports a callback (function form of defineConfig). We must
// resolve it to a plain config object before merging, because mergeConfig does
// not accept callbacks as either argument.
const resolvedViteConfig =
  typeof viteConfig === 'function'
    ? (viteConfig as (env: { mode: string; command: string }) => object)({ mode: 'test', command: 'serve' })
    : viteConfig

export default mergeConfig(
  resolvedViteConfig,
  defineConfig({
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
      exclude: ['node_modules', 'dist', '.idea', '.git', '.cache'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html'],
        exclude: [
          'node_modules/',
          'src/test/',
          '**/*.d.ts',
          '**/*.config.*',
          '**/mockData',
          'dist/',
        ],
      },
    },
  )
})
