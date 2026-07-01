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
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('react-dom') || id.includes('react-router') || id.includes('/react/')) return 'react-vendor'
          if (id.includes('@radix-ui')) return 'radix'
        },
      },
    },
  },
})
