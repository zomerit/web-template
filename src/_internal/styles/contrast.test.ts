import { describe, expect, it } from 'vitest'

/* eslint-disable sonarjs/super-linear-regex -- these parse the kit's own theme CSS, never input */

/**
 * The theme's WCAG promise, measured: every ink token on every surface it can sit on, in all four
 * modes. The default themes are AA (4.5:1 text, 3:1 UI), high contrast is AAA (7:1 text).
 *
 * Reads the real CSS — Tailwind's palette, the brand ramp, light.css, dark.css — and resolves each
 * token through its `var()` / `color-mix(in oklch, …)` chain, so a token edit that drops a pair
 * below its threshold fails here, naming the pair.
 */

type Vars = Record<string, string>

// Read from disk: vitest hands every `.css` import — `?raw` included — back as an empty string.
// Imported dynamically so the app's tsconfig (browser types only) never learns about `node:fs`.
const fs = await import(/* @vite-ignore */ 'node:' + 'fs')
const { createRequire } = await import(/* @vite-ignore */ 'node:' + 'module')
// Paths from the vitest root (the app folder): under jsdom `import.meta.url` is not a file URL.
const STYLES = 'src/_internal/styles'
const read = (path: string): string => fs.readFileSync(path, 'utf8')
const tailwindTheme = read(createRequire(fs.realpathSync('package.json')).resolve('tailwindcss/theme.css'))
const primitivesCss = read(`${STYLES}/primitives.css`)
const lightCss = read(`${STYLES}/themes/light.css`)
const darkCss = read(`${STYLES}/themes/dark.css`)

function declarations(css: string, selector: string): Vars {
  // At the start of a line: the files' header comments quote `:root { … }` as an example.
  const start = css.indexOf(`\n${selector} {`)
  if (start < 0) throw new Error(`no ${selector} block`)
  const body = css.slice(start, css.indexOf('}', start))
  const vars: Vars = {}
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim()
  return vars
}

const palette: Vars = {}
for (const m of tailwindTheme.matchAll(/(--color-[\w-]+):\s*([^;]+);/g)) palette[m[1]] = m[2].trim()
const brand = declarations(primitivesCss, '@theme')
const light = declarations(lightCss, ':root')
const lightMore = declarations(lightCss, ":root:not(.dark)[data-contrast='more']")
const dark = declarations(darkCss, '.dark')
const darkMore = declarations(darkCss, ".dark[data-contrast='more']")

type Oklch = [number, number, number]

function parse(value: string, vars: Vars): Oklch {
  const v = value.trim()
  const ref = v.match(/^var\((--[\w-]+)\)$/)
  if (ref) {
    const next = vars[ref[1]] ?? brand[ref[1]] ?? palette[ref[1]]
    if (!next) throw new Error(`unresolved ${ref[1]}`)
    return parse(next, vars)
  }
  const mix = v.match(/^color-mix\(in oklch,\s*(.+?)\s+(\d+)%,\s*(.+)\)$/)
  if (mix) {
    const [a, b, p] = [parse(mix[1], vars), parse(mix[3], vars), Number(mix[2]) / 100]
    return [a[0] * p + b[0] * (1 - p), a[1] * p + b[1] * (1 - p), a[2] * p + b[2] * (1 - p)]
  }
  // A `none` hue (Tailwind ≥ 4.3.5 writes its greys that way) is a missing component: read it as 0.
  const ok = v.match(/^oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+|none)\)$/)
  if (ok) return [Number(ok[1]) / 100, Number(ok[2]), ok[3] === 'none' ? 0 : Number(ok[3])]
  if (v === '#fff') return [1, 0, 0]
  if (v === '#000') return [0, 0, 0]
  throw new Error(`unsupported colour ${v}`)
}

function luminance([L, C, h]: Oklch): number {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, c)))
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

function ratio(fg: string, bg: string, vars: Vars): number {
  const [x, y] = [luminance(parse(`var(--color-${fg})`, vars)), luminance(parse(`var(--color-${bg})`, vars))]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const SURFACES = ['background', 'surface', 'surface-raised', 'surface-sunken', 'muted']
const INKS = ['foreground', 'muted-foreground', 'subtle-foreground', 'primary', 'destructive', 'success', 'warning']
const ACTIONS = ['primary', 'destructive', 'success', 'warning']

/** [ink, background, WCAG floor] — `text` takes the mode's text floor, `ui` is 3:1 (1.4.11). */
function pairs(): Array<[string, string, 'text' | 'ui']> {
  const out: Array<[string, string, 'text' | 'ui']> = []
  for (const bg of SURFACES) {
    for (const ink of INKS) out.push([ink, bg, 'text'])
    out.push(['input', bg, 'ui'], ['ring', bg, 'ui'])
  }
  for (const a of ACTIONS) {
    out.push([`${a}-foreground`, a, 'text'], [`${a}-subtle-foreground`, `${a}-subtle`, 'text'])
    // Body copy on a tint — a toast's or callout's description.
    out.push(['foreground', `${a}-subtle`, 'text'], ['muted-foreground', `${a}-subtle`, 'text'])
  }
  out.push(['primary-foreground', 'primary-hover', 'text'], ['destructive-foreground', 'destructive-hover', 'text'])
  for (const n of ['info', 'success', 'warning', 'error']) out.push([`notice-${n}-foreground`, `notice-${n}`, 'text'])
  out.push(['tooltip-foreground', 'tooltip', 'text'], ['input', 'input-bg', 'ui'])
  // RFC 0151 §4.5 — the app chrome's inverted surface, and the date grid's today ring.
  out.push(
    ['surface-inverted-foreground', 'surface-inverted', 'text'],
    ['surface-inverted-muted-foreground', 'surface-inverted', 'text'],
    ['surface-inverted-foreground', 'surface-inverted-active', 'text'],
    ['surface-inverted-foreground', 'surface-inverted-hover', 'text']
  )
  for (const bg of ['background', 'surface', 'surface-raised']) out.push(['today-ring', bg, 'ui'])
  return out
}

const MODES: Array<[string, Vars, number]> = [
  ['light', light, 4.5],
  ['dark', { ...light, ...dark }, 4.5],
  ['light, high contrast', { ...light, ...lightMore }, 7],
  ['dark, high contrast', { ...light, ...dark, ...darkMore }, 7],
]

describe.each(MODES)('%s theme', (_mode, vars, textFloor) => {
  it.each(pairs())('%s on %s', (fg, bg, kind) => {
    const floor = kind === 'ui' ? 3 : textFloor
    expect(ratio(fg, bg, vars)).toBeGreaterThanOrEqual(floor)
  })
})
