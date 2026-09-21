import type { HtmlTagDescriptor, Plugin } from 'vite'

/** Own module script, ahead of the app's — see `_internal/lib/preview-boot-guard.ts`. */
const GUARD_SRC = '/src/_internal/lib/preview-boot-guard.ts'

/**
 * Load the preview boot guard before the app.
 *
 * `injectTo: 'head-prepend'` is doing real work: module scripts execute in document order,
 * so being first in the head is what guarantees the guard's `error` listener is registered
 * before the browser evaluates `/src/main.tsx` and discovers the import that does not
 * resolve. Injected as a `src` rather than inlined so the guard stays ordinary, reviewable,
 * testable TypeScript instead of a string in a config file.
 *
 * `apply: 'serve'` — the guard exists for the dev-server preview. A production build resolves
 * its import graph at build time, so the failure it watches for cannot reach a built bundle;
 * a second HTML entry script would only complicate the build for a case that cannot happen.
 */
export function previewBootGuard(): Plugin {
  return {
    name: 'preview-boot-guard',
    apply: 'serve',
    transformIndexHtml() {
      return [
        { tag: 'script', attrs: { type: 'module', src: GUARD_SRC }, injectTo: 'head-prepend' },
      ] satisfies HtmlTagDescriptor[]
    },
  }
}
