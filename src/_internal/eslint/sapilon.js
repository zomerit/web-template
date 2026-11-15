/**
 * Platform ESLint plugin (framework-owned — consume, don't edit).
 *
 * Flat-config usage, in each app's `eslint.config.js`:
 *
 *   import sapilon from './src/_internal/eslint/sapilon.js'
 *   …
 *   plugins: { sapilon },
 *   rules: { 'sapilon/no-root-relative-static-url': 'error' },
 */

// RFC 0117 §7 — a literal `'/logo.png'` works when the app is served at `/` and 404s when a publish
// serves it at `/studio/`. The server's own routes stay absolute: they belong to the server, not to an app.
const SERVER_PATHS = /^\/(?:api|ws|files)(?:[/?#]|$)/
const STATIC_FILE =
  /\.(?:png|svg|ico|jpe?g|gif|webp|avif|js|mjs|json|webmanifest|css|woff2?|ttf|txt|xml|pdf|mp3|mp4|webm|wasm)(?:[?#].*)?$/i

/** Whether `value` is a root-relative path to a static file — `/logo.png`, never `//cdn/x.png` or `/api/x.json`. */
function isRootRelativeStaticUrl(value) {
  if (!value.startsWith('/') || value.startsWith('//') || /\s/.test(value)) return false
  return !SERVER_PATHS.test(value) && STATIC_FILE.test(value)
}

function isViteGlobArgument(node) {
  const call = node.parent
  const callee = call?.type === 'CallExpression' ? call.callee : undefined
  return callee?.type === 'MemberExpression' && callee.property.name === 'glob' && callee.object.type === 'MetaProperty'
}

const noRootRelativeStaticUrl = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow root-relative URLs to static files; the app may be served under a path, so resolve them with withBase().',
    },
    schema: [],
    messages: {
      rootRelative:
        "'{{value}}' is root-relative, so it breaks when the app is served under a path (RFC 0117). Use withBase('{{file}}') from '@internal/lib'.",
    },
  },
  create(context) {
    // Tests and generated clients name root paths on purpose (a fixture, the api's own `/favicon.ico`).
    if (/\.test\.[jt]sx?$|[/\\]generated[/\\]/.test(context.filename ?? '')) return {}
    function report(node, value) {
      context.report({ node, messageId: 'rootRelative', data: { value, file: value.replace(/^\/+/, '') } })
    }
    return {
      Literal(node) {
        // `import.meta.glob('/src/…')` takes a path from the Vite project root, not a URL.
        if (isViteGlobArgument(node)) return
        // A placeholder is an example of what to type, not a request this app makes.
        if (node.parent?.type === 'JSXAttribute' && node.parent.name.name === 'placeholder') return
        if (typeof node.value === 'string' && isRootRelativeStaticUrl(node.value)) report(node, node.value)
      },
      TemplateLiteral(node) {
        const first = node.quasis[0].value.cooked ?? ''
        const last = node.quasis[node.quasis.length - 1].value.cooked ?? ''
        if (node.quasis.length === 1) {
          if (isRootRelativeStaticUrl(first)) report(node, first)
          return
        }
        // `/icons/${name}.png`: starts at the root, ends in a static file — the middle is the app's own.
        if (first.startsWith('/') && !first.startsWith('//') && !SERVER_PATHS.test(first) && STATIC_FILE.test(last)) {
          report(node, `${first}…${last}`)
        }
      },
    }
  },
}

// A feature's barrel (`features/<name>/index.ts`) is its public API. Reaching past it couples two
// features through files either may move, and hides what one really needs from the other.
const FEATURE_INTERNALS = /^@\/features\/([^/]+)\/.+/

const noFeatureInternals = {
  meta: {
    type: 'problem',
    docs: { description: "Disallow importing another feature's internals; import from its barrel." },
    schema: [],
    messages: {
      internals:
        "'{{source}}' reaches into the `{{feature}}` feature. Import from '@/features/{{feature}}' and export what you need from its index.ts; share across features through src/components/ or src/types/.",
    },
  },
  create(context) {
    const filename = (context.filename ?? '').split('\\').join('/')
    if (/\.test\.[jt]sx?$/.test(filename)) return {}
    const own = /\/src\/features\/([^/]+)\//.exec(filename)?.[1]
    function check(node) {
      const source = node.source?.value
      const match = typeof source === 'string' ? FEATURE_INTERNALS.exec(source) : null
      if (!match || match[1] === own) return
      context.report({ node: node.source, messageId: 'internals', data: { source, feature: match[1] } })
    }
    return { ImportDeclaration: check, ExportNamedDeclaration: check, ExportAllDeclaration: check, ImportExpression: check }
  },
}

export default {
  meta: { name: 'sapilon' },
  rules: {
    'no-root-relative-static-url': noRootRelativeStaticUrl,
    'no-feature-internals': noFeatureInternals,
  },
}
