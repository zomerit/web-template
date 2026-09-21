import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'
import type { Plugin, HtmlTagDescriptor } from 'vite'
import { createProxyConfig, DEFAULT_API_TARGET } from './proxy.config.ts'
import { appVersion } from './src/_internal/scripts/app-version-plugin.ts'
import { previewBootGuard } from './src/_internal/scripts/preview-boot-guard-plugin.ts'

function internalHtml(): Plugin {
  const loaderCss = fs.readFileSync(path.resolve(import.meta.dirname, 'src/_internal/styles/loader.css'), 'utf-8')
  return {
    name: 'internal-html',
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { name: 'color-scheme', content: 'dark light' }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        {
          tag: 'meta',
          attrs: { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
          injectTo: 'head',
        },
        { tag: 'meta', attrs: { name: 'msapplication-TileColor', content: '#000000' }, injectTo: 'head' },
        { tag: 'style', children: loaderCss, injectTo: 'head' },
        {
          tag: 'div',
          attrs: { id: 'app-loader' },
          children: [{ tag: 'div', attrs: { class: 'loader-ring' } }],
          injectTo: 'body-prepend',
        },
      ] satisfies HtmlTagDescriptor[]
    },
  }
}

export default defineConfig(({ mode }) => {
  // Read the app's own `.env` files, including the plain (non-`VITE_`) vars — an empty prefix
  // is the only way `loadEnv` hands back `WEB_PORT`. Both values are written by the platform
  // when it gives a project its ports, so the app a developer starts by hand and the app the
  // test harness drives are the same app on the same port, talking to their own api.
  const env = loadEnv(mode, import.meta.dirname, '')
  const port = Number(env.WEB_PORT) || 5173

  return {
    plugins: [react(), tailwindcss(), internalHtml(), previewBootGuard(), appVersion()],
    server: {
      port,
      // Fail loudly on a taken port instead of drifting to the next one: a dev server that
      // moves silently is a dev server nobody else can find.
      strictPort: true,
      proxy: createProxyConfig(env.VITE_API_BASE_URL || DEFAULT_API_TARGET),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
        '@internal/ui': path.resolve(import.meta.dirname, './src/_internal/components/ui'),
        '@internal': path.resolve(import.meta.dirname, './src/_internal'),
      },
    },
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        treeshake: {
          moduleSideEffects(id) {
            return !id.split(path.sep).join('/').includes('/src/_internal/components/ui/')
          },
        },
        output: {
          manualChunks(id) {
            const normalizedId = id.split(path.sep).join('/')

            if (normalizedId.includes('node_modules')) {
              if (
                normalizedId.includes('react-dom') ||
                normalizedId.includes('react-router') ||
                normalizedId.includes('/react/')
              ) {
                return 'react-vendor'
              }
              if (normalizedId.includes('@radix-ui') || normalizedId.includes('/vaul/')) return 'radix'
              if (normalizedId.includes('@hey-api/client-fetch')) return 'api-client'
              if (normalizedId.includes('zustand')) return 'state'
              if (normalizedId.includes('tailwind-merge') || normalizedId.includes('/clsx/')) return 'style-utils'
              if (normalizedId.includes('date-fns')) return 'date'
              if (normalizedId.includes('marked')) return 'markdown'
              if (normalizedId.includes('@tiptap/pm') || normalizedId.includes('/prosemirror-')) return 'prosemirror'
              if (normalizedId.includes('@tiptap/extension-')) return 'tiptap-extensions'
              if (normalizedId.includes('@tiptap/')) return 'tiptap'
              if (normalizedId.includes('tippy.js') || normalizedId.includes('@popperjs')) return 'tippy'
              return
            }

            if (normalizedId.includes('/src/generated/')) return 'generated'
            if (normalizedId.includes('/src/_internal/components/ui/rich-text-editor/')) return 'rich-text-editor'
            if (normalizedId.includes('/src/_internal/components/ui/data-table/')) return 'data-table'
            if (normalizedId.includes('/src/_internal/components/ui/flow/')) return 'flow'
            if (normalizedId.includes('/src/_internal/components/ui/wizard/')) return 'flow'
            if (normalizedId.includes('/src/_internal/components/ui/date/')) return 'date'
            if (normalizedId.includes('/src/_internal/components/ui/')) return 'ui'
          },
        },
      },
    },
  }
})
