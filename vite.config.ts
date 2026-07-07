import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import fs from 'fs'
import type { Plugin, HtmlTagDescriptor } from 'vite'
import proxyConfig from './proxy.config'

function internalHtml(): Plugin {
  const loaderCss = fs.readFileSync(path.resolve(__dirname, 'src/_internal/styles/loader.css'), 'utf-8')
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

export default defineConfig({
  plugins: [react(), tailwindcss(), internalHtml()],
  server: {
    proxy: proxyConfig,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@internal/ui': path.resolve(__dirname, './src/_internal/components/ui'),
      '@internal/components/layout': path.resolve(__dirname, './src/_internal/components/layout'),
      '@internal': path.resolve(__dirname, './src/_internal'),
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
})
