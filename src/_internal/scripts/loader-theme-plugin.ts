import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import type { HtmlTagDescriptor, Plugin } from 'vite'

/**
 * `styles/loader-theme.js` as a file of its own, loaded by a classic `<script src>` in the head
 * (RFC 0149 §7 gap 4). It used to be inlined, and an inline script is exactly what a
 * Content-Security-Policy of `script-src 'self'` refuses. A classic script without `async` or
 * `defer` still blocks the parser, so it runs before the loader's first paint, as before.
 *
 * The name carries a hash of the contents, so a CDN can keep it as long as the other `assets/`
 * files; the dev server answers the same path.
 */
export function loaderTheme(base: string, appRoot: string): Plugin {
  const source = fs
    .readFileSync(path.resolve(appRoot, 'src/_internal/styles/loader-theme.js'), 'utf-8')
    .replaceAll('__BASE_URL__', base)
  const fileName = `assets/loader-theme-${createHash('sha256').update(source).digest('hex').slice(0, 10)}.js`
  const url = `${base}${fileName}`
  return {
    name: 'loader-theme',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== url) return next()
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
        res.end(source)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName, source })
    },
    transformIndexHtml() {
      // Before the loader's first paint: puts `.dark` on <html> when the app will open dark.
      return [{ tag: 'script', attrs: { src: url }, injectTo: 'head' }] satisfies HtmlTagDescriptor[]
    },
  }
}
