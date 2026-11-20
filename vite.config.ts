import { defineConfig, loadEnv } from 'vite'
import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'
import type { Plugin, HtmlTagDescriptor } from 'vite'
import { createProxyConfig, DEFAULT_API_TARGET } from './proxy.config.ts'
import { appVersion } from './src/_internal/scripts/app-version-plugin.ts'
import { previewBootGuard } from './src/_internal/scripts/preview-boot-guard-plugin.ts'

/**
 * Where this app is served (RFC 0117): `/` on its own address, `/<name>/` when a publish puts it on its
 * server's one address. The platform's boot code reads it back from `import.meta.env.BASE_URL`.
 */
const base = process.env.SAPILON_BASE_PATH || '/'

function internalHtml(): Plugin {
  const loaderCss = fs.readFileSync(path.resolve(import.meta.dirname, 'src/_internal/styles/loader.css'), 'utf-8')
  const loaderTheme = fs
    .readFileSync(path.resolve(import.meta.dirname, 'src/_internal/styles/loader-theme.js'), 'utf-8')
    .replaceAll('__BASE_URL__', base)
  return {
    name: 'internal-html',
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { name: 'color-scheme', content: 'dark light' }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        // `default`, never `black-translucent`: with the translucent style iOS moves the web view up
        // under the status bar without growing it, so the page is short by exactly
        // safe-area-inset-top and the last strip of the screen is a blank band the page cannot
        // paint (verified on the iOS 18 simulator, 2026-09). The trade-off: `default` starts the
        // page *below* the status bar (safe-area-inset-top is 0 — iOS paints that band itself), but
        // the page gets the rest of the screen, bottom inset included. A full-height page won over a
        // usable status-bar band (re-measured 2026-09-25).
        {
          tag: 'meta',
          attrs: { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
          injectTo: 'head',
        },
        { tag: 'meta', attrs: { name: 'msapplication-TileColor', content: '#000000' }, injectTo: 'head' },
        // Before the loader's first paint: puts `.dark` on <html> when the app will open dark.
        { tag: 'script', children: loaderTheme, injectTo: 'head' },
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

/**
 * `[chunk, ...path fragments]` — a module goes to the first chunk one of whose fragments its path
 * contains, so a narrower fragment sits above the broader one it is part of (`@tiptap/pm` before
 * `@tiptap/`). A module that matches nothing is left to Rollup.
 */
type ChunkRule = [chunk: string, ...fragments: string[]]

const VENDOR_CHUNKS: ChunkRule[] = [
  ['react-vendor', 'react-dom', 'react-router', '/react/'],
  ['radix', '@radix-ui', '/vaul/'],
  ['api-client', '@hey-api/client-fetch'],
  ['state', 'zustand'],
  ['style-utils', 'tailwind-merge', '/clsx/'],
  ['date', 'date-fns'],
  ['markdown', 'marked'],
  ['prosemirror', '@tiptap/pm', '/prosemirror-'],
  ['tiptap-extensions', '@tiptap/extension-'],
  ['tiptap', '@tiptap/'],
  ['tippy', 'tippy.js', '@popperjs'],
]

const APP_CHUNKS: ChunkRule[] = [
  ['generated', '/src/generated/'],
  ['rich-text-editor', '/src/_internal/components/ui/rich-text-editor/'],
  ['data-table', '/src/_internal/components/ui/data-table/'],
  ['flow', '/src/_internal/components/ui/flow/', '/src/_internal/components/ui/wizard/'],
  ['date', '/src/_internal/components/ui/date/'],
  ['ui', '/src/_internal/components/ui/'],
]

export default defineConfig(({ mode }) => {
  // Read the app's own `.env` files, including the plain (non-`VITE_`) vars — an empty prefix
  // is the only way `loadEnv` hands back `WEB_PORT`. Both values are written by the platform
  // when it gives a project its ports, so the app a developer starts by hand and the app the
  // test harness drives are the same app on the same port, talking to their own api.
  const env = loadEnv(mode, import.meta.dirname, '')
  const port = Number(env.WEB_PORT) || 5173

  return {
    base,
    // The React Compiler memoizes components and hooks at build time — the conventions' "never
    // useMemo / useCallback / React.memo" rule is only true because of this preset.
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      internalHtml(),
      previewBootGuard(),
      appVersion(),
    ],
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
            const table = normalizedId.includes('node_modules') ? VENDOR_CHUNKS : APP_CHUNKS
            return table.find(([, ...fragments]) => fragments.some((f) => normalizedId.includes(f)))?.[0]
          },
        },
      },
    },
  }
})
