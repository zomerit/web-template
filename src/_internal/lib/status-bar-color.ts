/**
 * Keep the browser's `theme-color` in step with the status-bar fill the app actually paints.
 *
 * On Android — and in any Chrome-installed app — the system paints the status bar with
 * `theme-color`. The manifest's value is baked in at install time, so an app installed in light
 * mode keeps a white status bar forever once the user switches to dark. Rewriting the meta on
 * every theme change fixes that.
 *
 * The colour to use is exactly what `Layout` paints into the `--safe-top` band, so it is read
 * from `--safe-top-fill` rather than hard-coded here — one source of truth, and an app that
 * rethemes its chrome gets the matching status bar for free.
 *
 * An installed iOS app (status-bar style `default`, see vite.config.ts) paints the status-bar
 * band above the page with `theme-color` too — live, on every change — and picks the clock's
 * ink to suit it (verified on the iOS 18 simulator, 2026-09-25). The page itself never reaches
 * that band, so this meta is the only way to colour it. Before React mounts, the boot script
 * (`styles/loader-theme.js`) sets it to the loader's colour.
 *
 * The value is passed through in whatever colour syntax the token uses — `oklch(...)` for the
 * theme palette. A browser too old to parse that simply keeps the manifest's `theme_color`, and
 * it could not have rendered the app's own oklch tokens either, so there is nothing to convert.
 */

/** The colour `Layout` paints into the status-bar band, as a CSS colour string ('' if unset). */
export function readStatusBarFill(root: HTMLElement = document.documentElement): string {
  const style = getComputedStyle(root)
  const fill = style.getPropertyValue('--safe-top-fill').trim()
  return fill || style.getPropertyValue('--color-surface').trim()
}

/** Write `color` into `<meta name="theme-color">`, adding the meta if the app has none. */
export function setThemeColorMeta(color: string): void {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = color
}

/** Point `theme-color` at the current status-bar fill. Call it whenever the theme changes. */
export function syncThemeColorMeta(): void {
  if (typeof document === 'undefined') return
  const color = readStatusBarFill()
  if (color) setThemeColorMeta(color)
}
