import { defineConfig } from 'vitest/config'
import path from 'path'

// Unit-test harness (RFC 0039 §4): `lib/` function tests colocated as
// `src/features/<name>/lib/*.test.ts`. Node environment — component tests are a later
// layer; user-visible behaviour is covered by the workspace's e2e suite.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', 'src/_internal/**'],
  },
  resolve: {
    alias: {
      '@internal': path.resolve(__dirname, 'src/_internal'),
      '@': path.resolve(__dirname, 'src'),
    },
  },
})
