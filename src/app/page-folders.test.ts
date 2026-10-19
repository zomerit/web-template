import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * `.claude/web.md` — "Every route has its own page folder, named after its path". Reads the
 * router files and feature barrels as source and checks that each `<Route>` renders
 * `features/<feature>/pages/<page-name>/<PageName>.tsx`, with `<page-name>` taken from the path.
 */

// Pages the app renders in place of the shell (a landing page, an onboarding gate): no route
// renders them, so the orphan check skips them. Folder paths, e.g. '/src/features/x/pages/y'.
const SHELL_PAGES: string[] = []

const sources = import.meta.glob<string>(
  ['/src/**/*.tsx', '/src/features/*/index.ts', '!/src/_internal/**', '!/src/**/*.test.tsx'],
  { query: '?raw', import: 'default', eager: true }
)

const PAGE_FILE = /^(\/src\/features\/[^/]+\/pages\/([^/]+))\/[^/]+\.tsx$/

type Origin = { spec: string; name: string }
type RouteInfo = { file: string; path: string; pages: string[]; redirect: boolean }

const pascal = (kebab: string) => kebab.replace(/(^|-)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase())
const singular = (seg: string) => (seg.endsWith('ies') ? `${seg.slice(0, -3)}y` : seg.replace(/s$/, ''))
const folderName = (folder: string) => folder.split('/').at(-1) ?? ''
const parse = (file: string) =>
  ts.createSourceFile(file, sources[file], ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

function normalize(path: string): string {
  const out: string[] = []
  for (const part of path.split('/')) {
    if (part === '..') out.pop()
    else if (part !== '.') out.push(part)
  }
  return out.join('/')
}

function resolveModule(fromFile: string, spec: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = `/src/${spec.slice(2)}`
  else if (spec.startsWith('.')) base = normalize(`${fromFile.slice(0, fromFile.lastIndexOf('/'))}/${spec}`)
  else return null
  return [base, `${base}.tsx`, `${base}.ts`, `${base}/index.ts`].find((candidate) => candidate in sources) ?? null
}

/** The page folder an exported name comes from, following barrel re-exports. */
function resolvePage(file: string | null, name: string): string | null {
  if (!file) return null
  const page = file.match(PAGE_FILE)
  if (page) return page[1]
  if (!file.endsWith('/index.ts')) return null
  for (const statement of parse(file).statements) {
    if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier) continue
    if (!statement.exportClause || !ts.isNamedExports(statement.exportClause)) continue
    const element = statement.exportClause.elements.find((e) => e.name.text === name)
    if (!element) continue
    const spec = (statement.moduleSpecifier as ts.StringLiteral).text
    return resolvePage(resolveModule(file, spec), element.propertyName?.text ?? name)
  }
  return null
}

/** `lazy(() => import('@/features/x').then((m) => ({ default: m.XPage })))` → the import and the name. */
function lazyOrigin(call: ts.CallExpression): Origin | null {
  let origin: Origin | null = null
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [arg] = node.arguments
      if (arg && ts.isStringLiteral(arg)) origin = { spec: arg.text, name: origin?.name ?? 'default' }
    }
    if (ts.isPropertyAssignment(node) && node.name.getText() === 'default' && origin) {
      if (ts.isPropertyAccessExpression(node.initializer)) origin.name = node.initializer.name.text
    }
    ts.forEachChild(node, visit)
  }
  visit(call)
  return origin
}

function jsxAttribute(node: ts.JsxOpeningLikeElement, name: string): ts.JsxAttribute | undefined {
  return node.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name)
}

/** `import { A, B as C } from '…'` → each local name and where it comes from. */
function importOrigins(node: ts.ImportDeclaration, origins: Map<string, Origin>) {
  const bindings = node.importClause?.namedBindings
  if (!bindings || !ts.isNamedImports(bindings)) return
  const spec = (node.moduleSpecifier as ts.StringLiteral).text
  for (const el of bindings.elements) origins.set(el.name.text, { spec, name: el.propertyName?.text ?? el.name.text })
}

/** `const X = lazy(…)` → the name and where its module comes from. */
function lazyBinding(node: ts.VariableDeclaration): [string, Origin] | null {
  const init = node.initializer
  if (!ts.isIdentifier(node.name) || !init || !ts.isCallExpression(init)) return null
  if (init.expression.getText() !== 'lazy') return null
  const origin = lazyOrigin(init)
  return origin ? [node.name.text, origin] : null
}

/** `<Route path="…" element={…}>` → its path and every tag its element renders. */
function routeElement(node: ts.Node): { path: string; tags: string[] } | null {
  const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null
  if (!opening || opening.tagName.getText() !== 'Route') return null
  const path = jsxAttribute(opening, 'path')?.initializer
  const element = jsxAttribute(opening, 'element')?.initializer
  if (!path || !ts.isStringLiteral(path) || !element) return null
  const tags: string[] = []
  const collect = (n: ts.Node) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) tags.push(n.tagName.getText())
    ts.forEachChild(n, collect)
  }
  collect(element)
  return { path: path.text, tags }
}

function collectRoutes(file: string): RouteInfo[] {
  const sf = parse(file)
  const origins = new Map<string, Origin>()
  const redirects = new Set(['Navigate'])
  const elements: { path: string; tags: string[] }[] = []

  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) importOrigins(node, origins)
    const lazy = ts.isVariableDeclaration(node) ? lazyBinding(node) : null
    if (lazy) origins.set(...lazy)
    // A local component that only exists to redirect (`<Navigate … />`) renders no page.
    if (ts.isFunctionDeclaration(node) && node.name && node.getText().includes('<Navigate')) {
      redirects.add(node.name.text)
    }
    const route = routeElement(node)
    if (route) elements.push(route)
    ts.forEachChild(node, visit)
  }
  visit(sf)

  return elements.map(({ path, tags }) => {
    const pages = tags.flatMap((tag) => {
      const origin = origins.get(tag)
      const page = origin && resolvePage(resolveModule(file, origin.spec), origin.name)
      return page ? [page] : []
    })
    return { file, path, pages: [...new Set(pages)], redirect: tags.every((tag) => redirects.has(tag)) }
  })
}

/** The folder names a route's path allows (web.md's table). Empty for paths that name no page. */
function expectedNames(path: string): string[] {
  // `/public/…` groups the pages shown without a session (web.md, "Public pages"): it names no page.
  const segs = path
    .replace(/\/\*$/, '')
    .split('/')
    .filter(Boolean)
    .filter((seg, i) => !(i === 0 && seg === 'public'))
  const last = segs.at(-1)
  const prev = segs.at(-2)
  if (!last || last === '*') return []
  if (last === 'new' && prev) return [`new-${singular(prev)}`, `${singular(prev)}-detail`]
  if (last.startsWith(':') && prev) return [`${singular(prev)}-detail`]
  // Under an entity scope (`apps/:appId/…`) the entity prefixes the name; grouping segments drop.
  for (let i = segs.length - 2; i > 0; i--) {
    if (segs[i].startsWith(':')) return [`${singular(segs[i - 1])}-${last}`]
  }
  return [last]
}

const routeFiles = Object.keys(sources).filter((file) => file.endsWith('.tsx') && sources[file].includes('<Route'))
const routes = routeFiles.flatMap(collectRoutes)
const pageFolders = [...new Set(Object.keys(sources).flatMap((file) => file.match(PAGE_FILE)?.[1] ?? []))]
const barrels = Object.keys(sources).filter((file) => file.endsWith('/index.ts'))

describe('page folders follow their routes', () => {
  it('finds the routers', () => {
    expect(routes.length).toBeGreaterThan(0)
  })

  it('puts every page in its own folder, never directly under pages/', () => {
    const loose = Object.keys(sources).filter((file) => /^\/src\/features\/[^/]+\/pages\/[^/]+\.tsx$/.test(file))
    expect(loose).toEqual([])
  })

  it('gives every page folder a main file exporting the PascalCase folder name', () => {
    const violations = pageFolders.flatMap((folder) => {
      const name = pascal(folderName(folder))
      const main = `${folder}/${name}.tsx`
      if (!(main in sources)) return [`${folder}: missing ${name}.tsx`]
      const exported = parse(main).statements.some(
        (s) =>
          (ts.isFunctionDeclaration(s) || ts.isVariableStatement(s)) &&
          s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
          (ts.isFunctionDeclaration(s)
            ? s.name?.text === name
            : s.declarationList.declarations.some((d) => d.name.getText() === name))
      )
      return exported ? [] : [`${main}: must export ${name} (no Page/SubPage suffix)`]
    })
    expect(violations).toEqual([])
  })

  it('exports each page from its barrel as <Name>Page', () => {
    const violations = barrels.flatMap((barrel) =>
      parse(barrel).statements.flatMap((s) => {
        if (!ts.isExportDeclaration(s) || !s.moduleSpecifier || !s.exportClause) return []
        if (!ts.isNamedExports(s.exportClause)) return []
        const target = resolveModule(barrel, (s.moduleSpecifier as ts.StringLiteral).text)
        const page = target?.match(PAGE_FILE)
        if (!page || target !== `${page[1]}/${pascal(page[2])}.tsx`) return []
        return s.exportClause.elements
          .filter((e) => (e.propertyName?.text ?? e.name.text) === pascal(page[2]))
          .filter((e) => e.name.text !== `${pascal(page[2])}Page`)
          .map((e) => `${barrel}: export ${pascal(page[2])} as ${pascal(page[2])}Page, not ${e.name.text}`)
      })
    )
    expect(violations).toEqual([])
  })

  it('renders a page folder named after each route path', () => {
    const violations = routes.flatMap(({ file, path, pages, redirect }) => {
      if (redirect || expectedNames(path).length === 0) return []
      if (pages.length === 0) return [`${file}: <Route path="${path}"> renders no features/*/pages/* folder`]
      const expected = expectedNames(path)
      return pages
        .filter((page) => !expected.includes(folderName(page)))
        .map((page) => `${file}: <Route path="${path}"> renders ${page}, expected pages/${expected.join(' or pages/')}`)
    })
    expect(violations).toEqual([])
  })

  it('renders each page from one path (a second url is a redirect)', () => {
    const pathsByPage = new Map<string, string[]>()
    for (const { path, pages } of routes) {
      for (const page of pages) pathsByPage.set(page, [...(pathsByPage.get(page) ?? []), path])
    }
    const violations = [...pathsByPage].flatMap(([page, paths]) => {
      if (paths.length === 1) return []
      // One page that both creates and edits serves `new` and `:id` under the same parent.
      const [a, b] = paths.map((p) => p.split('/'))
      const createEdit =
        paths.length === 2 &&
        a.slice(0, -1).join('/') === b.slice(0, -1).join('/') &&
        [a.at(-1), b.at(-1)].includes('new') &&
        [a.at(-1), b.at(-1)].some((seg) => seg?.startsWith(':'))
      return createEdit ? [] : [`${page} is rendered by ${paths.join(', ')}`]
    })
    expect(violations).toEqual([])
  })

  it('routes every page folder', () => {
    // Shell pages render in place of the shell, so they count as routed.
    const routed = new Set([...routes.flatMap((route) => route.pages), ...SHELL_PAGES])
    const orphans = pageFolders.filter((folder) => !routed.has(folder))
    expect(orphans).toEqual([])
  })
})
