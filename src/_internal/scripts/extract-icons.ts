/**
 * Generates the two icon registries from actual usage in the codebase, with no
 * runtime dependency on @material-symbols-svg/react (paths are inlined).
 *
 *   src/_internal/components/ui/icons.ts  — ui-kit-private icons (only what the
 *                                           kit's own primitives render).
 *   src/icons.ts (@/icons)                — project-owned registry: app-specific
 *                                           icons + re-exports of the shared
 *                                           ui-kit icons, so all app/feature code
 *                                           imports icons from a single source.
 *
 * Each icon is a separate named export (`export const Add: AppIcon = { path }`)
 * so unused icons tree-shake away per fork. Icons are weight 400 unless the name
 * carries a weight suffix — `WarningW700` is the rounded W700 `Warning` (any of
 * W100…W700). Re-run after adding/removing an icon import anywhere in the app:
 *
 *   npm run icons:generate
 */

import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')
const SRC = path.join(ROOT, 'src')
const INTERNAL_ICONS_FILE = path.join(SRC, '_internal/components/ui/icons.ts')
const APP_ICONS_FILE = path.join(SRC, 'icons.ts')
// Resolved via Node's own (ESM-aware) module resolution rather than a
// hardcoded relative path, so this works whether node_modules is hoisted to a
// parent workspace root (sapilon monorepo apps) or local to the project
// (standalone template repos).
const DIST_DIR = path.dirname(fileURLToPath(import.meta.resolve('@material-symbols-svg/react/rounded')))
const PRETTIER_BIN = fileURLToPath(import.meta.resolve('prettier/bin/prettier.cjs'))

const GENERATED_BY = 'src/_internal/scripts/extract-icons.ts (npm run icons:generate)'

// --- 1. Scan every .ts/.tsx for icon imports, partition by layer -------------

function walk(dir: string, acc: string[]): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, acc)
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(p)
  }
  return acc
}

// Matches imports from the kit icons module via any of its specifiers.
const IMPORT_RE =
  /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"](?:@internal\/ui\/icons|@\/icons|(?:\.\.\/)+icons|\.\/icons)['"]/g

const NON_ICON = new Set(['AppIcon', 'ICONS', 'Icon'])

const internalNames = new Set<string>()
const appNames = new Set<string>()

for (const file of walk(SRC, [])) {
  // The kit registry serves the kit *and* the Zomerit-only `_shared` tier, which imports its icons
  // from '@internal/ui/icons' (it can't use '@/icons': each app owns its own). A fork without a
  // `_shared` folder is unaffected.
  const isInternal = file.startsWith(path.join(SRC, '_internal')) || file.startsWith(path.join(SRC, '_shared'))
  // Generated files are outputs, not usage sources.
  if (file === INTERNAL_ICONS_FILE || file === APP_ICONS_FILE) continue
  const content = fs.readFileSync(file, 'utf8')
  let m: RegExpExecArray | null
  while ((m = IMPORT_RE.exec(content))) {
    for (let name of m[1].split(',')) {
      // Use the source name, dropping any `as Alias` rename and a leading `type`.
      name = name
        .trim()
        .replace(/^type\s+/, '')
        // eslint-disable-next-line sonarjs/super-linear-regex -- runs on our own source files, not input
        .split(/\s+as\s+/)[0]
        .trim()
      if (!name || NON_ICON.has(name)) continue
      ;(isInternal ? internalNames : appNames).add(name)
    }
  }
}

const internalList = [...internalNames].sort()
const appOnlyList = [...appNames].filter((n) => !internalNames.has(n)).sort()
const sharedList = [...appNames].filter((n) => internalNames.has(n)).sort()
const allNames = [...new Set([...internalList, ...appOnlyList])].sort()

console.log(
  `Icons — kit-private: ${internalList.length}, app-only: ${appOnlyList.length}, ` +
    `shared (re-exported to @/icons): ${sharedList.length}`
)

// --- 2. Build export-name → icon file map from the W400 barrel ---------------

const barrelPath = path.join(DIST_DIR, 'w400.js')
const barrel = fs.readFileSync(barrelPath, 'utf8')
const exportToFile: Record<string, string> = {}
for (const line of barrel.split('\n')) {
  const m = line.match(/^export \{([^}]+)\} from '(\.\/icons\/[^']+)'/)
  if (!m) continue
  const file = m[2].replace('.js', '')
  for (const name of m[1].split(',').map((s) => s.trim())) exportToFile[name] = file
}

// --- 3. Extract the rounded path for each used icon, at its weight -----------

const paths: Record<string, string> = {}
/** The same glyph's filled (FILL 1) path, where the source has one — see AppIcon.filled. */
const filledPaths: Record<string, string> = {}
const missing: string[] = []
for (const name of allNames) {
  // No Material Symbols export ends in `W<digit>00`, so the suffix is unambiguous.
  const [, base, weight = '400'] = name.match(/^(.+?)(?:W([1-7]00))?$/)!
  const rel = exportToFile[base]
  const iconFile = rel && path.join(DIST_DIR, rel + '.js')
  if (!iconFile || !fs.existsSync(iconFile)) {
    missing.push(name)
    continue
  }
  const src = fs.readFileSync(iconFile, 'utf8')
  // Each icon module holds two pathData blocks — `regular` first, then `filled`
  // — and both carry a "400" key. A `*Fill` export (CircleFill) aliases the
  // filled one, so select the block before matching; otherwise every filled
  // icon silently renders its outlined twin.
  const filledBlock = src.split(/\bfilled:/)[1]
  const isFillExport = base.endsWith('Fill')
  const block = isFillExport ? filledBlock : src
  const weightRe = () => new RegExp(`"${weight}":\\s*"([^"]+)"`)
  const m = block?.match(weightRe())
  if (!m) {
    missing.push(`${name} (no "${weight}" path)`)
    continue
  }
  paths[name] = m[1]
  // A `*Fill` export is already the filled glyph — a `filled` twin would be the same path.
  if (!isFillExport) {
    const f = filledBlock?.match(weightRe())
    if (f && f[1] !== m[1]) filledPaths[name] = f[1]
  }
}
if (missing.length) {
  console.error('Missing icons:', missing)
  process.exit(1)
}

// --- 4. Emit the two registry files ------------------------------------------

// A Material Symbols name that is also a JS global (`Error`) keeps its name: renaming it would
// break every project's `import { Error } from '@/icons'`.
const shadowsGlobal = (name: string) =>
  name in globalThis
    ? `// eslint-disable-next-line sonarjs/no-globals-shadowing -- the icon's Material Symbols name\n`
    : ''

const constLine = (name: string) =>
  shadowsGlobal(name) +
  `export const ${name}: AppIcon = { path: '${paths[name]}'` +
  (filledPaths[name] ? `, filled: '${filledPaths[name]}'` : '') +
  ` }`

function prettify(files: string[]) {
  execFileSync(PRETTIER_BIN, ['--write', ...files], { stdio: 'inherit' })
}

const internalTs = `// Auto-generated by ${GENERATED_BY} — do not edit manually.
// ui-kit-private icons: the glyphs the _internal primitives themselves render.
// App/feature code must NOT import from here — import from '@/icons' instead.
// Source: @material-symbols-svg/react rounded, W400 unless the name ends in a weight (W700).

export type AppIcon = {
  path: string
  /**
   * The same glyph at FILL 1 — the solid twin iOS/Material use to mark a *selected* nav item.
   * Rendered by \`<Icon filled>\`; absent on glyphs the source has no filled variant for (and on
   * the \`*Fill\` exports, which are already filled), where \`filled\` falls back to the outline.
   */
  filled?: string
}

${internalList.map(constLine).join('\n')}
`

const reexport = sharedList.length
  ? `// Shared ui-kit icons, re-exported so the whole app imports icons from one place.\n` +
    `export { ${sharedList.join(', ')} } from '@internal/ui/icons'\n\n`
  : ''

const appTs = `// Auto-generated by ${GENERATED_BY} — do not edit manually.
// Project-owned icon registry. Import every icon in app/feature code from here:
//   import { Add, Storage } from '@/icons'
// '@internal/ui/icons' is the ui-kit's private set — do not import it directly.
// Source: @material-symbols-svg/react rounded, W400 unless the name ends in a weight (W700).

import type { AppIcon } from '@internal/ui/icons'
export type { AppIcon }

${reexport}${appOnlyList.map(constLine).join('\n')}
`

fs.writeFileSync(INTERNAL_ICONS_FILE, internalTs)
fs.writeFileSync(APP_ICONS_FILE, appTs)
prettify([INTERNAL_ICONS_FILE, APP_ICONS_FILE])
console.log(`Wrote ${INTERNAL_ICONS_FILE}`)
console.log(`Wrote ${APP_ICONS_FILE}`)
