import DOMPurify from 'dompurify'

// A tree draws the same few icons on hundreds of rows, on every render: sanitize each string once.
const cache = new Map<string, string>()
const CACHE_LIMIT = 500

/**
 * An SVG string safe to inject as a tree icon. Only SVG elements and filters survive — scripts,
 * `on*` handlers, `<foreignObject>` and `javascript:` links are dropped — so an icon that came
 * from data (a record, an upload, an api) cannot run code in the app.
 */
export function sanitizeSvg(svg: string): string {
  const known = cache.get(svg)
  if (known !== undefined) return known
  const clean = DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true } })
  if (cache.size >= CACHE_LIMIT) cache.clear()
  cache.set(svg, clean)
  return clean
}
