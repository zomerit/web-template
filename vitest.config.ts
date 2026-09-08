import { defineConfig } from 'vitest/config'
import path from 'path'

// Unit-test harness (RFC 0039 §4): `lib/` function tests colocated as
// `src/features/<name>/lib/*.test.ts`. Node environment — component tests are a later
// layer; user-visible behaviour is covered by the workspace's e2e suite.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // `_internal` ships mirrored ui-kit tests that need the jsdom harness of the
    // fork they come from; they are covered there, not here.
    exclude: ['**/node_modules/**', 'src/_internal/**'],
    // A fresh project has no tests of its own yet — that is not a failure.
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      '@internal/ui': path.resolve(__dirname, 'src/_internal/components/ui'),
      '@internal': path.resolve(__dirname, 'src/_internal'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
})
