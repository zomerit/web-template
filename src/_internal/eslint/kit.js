/**
 * ui-kit ESLint plugin (framework-owned — consume, don't edit).
 *
 * Flat-config usage, in each app's `eslint.config.js`:
 *
 *   import kit from './src/_internal/eslint/kit.js'
 *   …
 *   plugins: { kit },
 *   rules: { 'kit/no-filled-ink-override': 'error' },
 */

// ── which primitives paint their own filled surface, and the ink they put on it ──
//
// A `className` colour on one of these silently *replaces* the kit's ink (`cn` is
// tailwind-merge — same utility group, caller wins), so the label ends up drawn in
// a colour that was never checked against the fill behind it. `null` marks a variant
// whose surface is transparent/neutral: recolouring the ink there is legitimate
// (`<Button variant="ghost" className="text-destructive">` is a normal text button).
const FILLED = {
  AlertDialogAction: { ink: 'text-destructive-foreground' },
  Button: {
    prop: 'variant',
    defaultVariant: 'solid',
    variants: {
      solid: 'text-primary-foreground',
      destructive: 'text-destructive-foreground',
      outline: null,
      ghost: null,
      unstyled: null,
    },
  },
}

// Semantic ink tokens (themes/light.css + dark.css). Anything here after `text-`
// is a colour, not a size/alignment utility.
const SEMANTIC_INK = new Set([
  'foreground',
  'muted-foreground',
  'subtle-foreground',
  'inverted-foreground',
  'primary',
  'primary-foreground',
  'primary-subtle-foreground',
  'destructive',
  'destructive-foreground',
  'destructive-subtle-foreground',
  'success',
  'success-foreground',
  'success-subtle-foreground',
  'warning',
  'warning-foreground',
  'warning-subtle-foreground',
])

// Raw palette: `text-red-500`, `text-white`, … Deliberately narrow so the `text-`
// utilities that are *not* colours (`text-sm`, `text-center`, `text-nowrap`,
// `text-balance`, `text-2xl`) never match.
const PALETTE_INK = /^(white|black|current|transparent|inherit|[a-z]+-\d{2,3})$/

/** `text-destructive/70` → `text-destructive`; non-`text-` classes → null. */
function inkClass(cls) {
  if (!cls.startsWith('text-')) return null
  const value = cls.slice(5).split('/')[0]
  return SEMANTIC_INK.has(value) || PALETTE_INK.test(value) ? `text-${value}` : null
}

/**
 * Every string that can reach the class list — through `cn(…)`, `clsx(…)`, `&&`,
 * ternaries, arrays and template literals — so the rule sees `cn(s.base, 'text-destructive')`
 * as well as a bare literal. Dynamic parts (identifiers, member expressions, calls we
 * can't see into) are simply not collected; the rule only ever reports what it read.
 */
function collectClasses(node, out = []) {
  if (!node) return out
  switch (node.type) {
    case 'Literal':
      if (typeof node.value === 'string') out.push(...node.value.split(/\s+/).filter(Boolean))
      break
    case 'TemplateLiteral':
      for (const quasi of node.quasis) out.push(...quasi.value.cooked.split(/\s+/).filter(Boolean))
      for (const expr of node.expressions) collectClasses(expr, out)
      break
    case 'JSXExpressionContainer':
      collectClasses(node.expression, out)
      break
    case 'CallExpression':
      for (const arg of node.arguments) collectClasses(arg, out)
      break
    case 'LogicalExpression':
      collectClasses(node.left, out)
      collectClasses(node.right, out)
      break
    case 'ConditionalExpression':
      collectClasses(node.consequent, out)
      collectClasses(node.alternate, out)
      break
    case 'ArrayExpression':
      for (const el of node.elements) collectClasses(el, out)
      break
    default:
      break
  }
  return out
}

const noFilledInkOverride = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow a text-colour className on a ui-kit primitive that already paints its own filled surface — tailwind-merge replaces the kit ink, producing unchecked contrast (e.g. red-on-red).',
    },
    schema: [],
    messages: {
      overridden:
        '`{{cls}}` replaces `{{ink}}` on <{{name}}{{variant}}>, which already paints its own fill — the label is drawn on an unchecked background. `text-*` semantic tokens are the *fill* colour; the ink that belongs on a fill is `{{ink}}`. Drop the class, or use a variant whose surface is transparent.',
    },
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier') return
        const name = node.name.name
        const spec = FILLED[name]
        if (!spec) return

        const attrs = node.attributes.filter((a) => a.type === 'JSXAttribute')
        const attr = (n) => attrs.find((a) => a.name.type === 'JSXIdentifier' && a.name.name === n)

        // A spread could carry `variant`/`className`; we can't see through it.
        if (node.attributes.some((a) => a.type === 'JSXSpreadAttribute')) return

        let ink = spec.ink
        let variantLabel = ''
        if (spec.prop) {
          if (attr('unstyled')) return
          const variantAttr = attr(spec.prop)
          let variant = spec.defaultVariant
          if (variantAttr) {
            const v = variantAttr.value
            if (v && v.type === 'Literal' && typeof v.value === 'string') variant = v.value
            else return // computed variant — unknowable, stay quiet
          }
          if (!(variant in spec.variants)) return
          ink = spec.variants[variant]
          variantLabel = ` ${spec.prop}="${variant}"`
        }
        if (!ink) return // transparent surface — recolouring the ink is fine

        const classNameAttr = attr('className')
        if (!classNameAttr) return

        for (const cls of collectClasses(classNameAttr.value)) {
          const found = inkClass(cls)
          if (found && found !== ink) {
            context.report({
              node: classNameAttr,
              messageId: 'overridden',
              data: { cls: found, ink, name, variant: variantLabel },
            })
            return
          }
        }
      },
    }
  },
}

/** The class lists in one string or template literal, each as its own array (a template's quasis are one list). */
function classLists(node) {
  if (node.type === 'Literal') return typeof node.value === 'string' ? [node.value.split(/\s+/).filter(Boolean)] : []
  return [node.quasis.flatMap((quasi) => quasi.value.cooked.split(/\s+/).filter(Boolean))]
}

/** Run `check(classes, node)` on every string in the file — class strings live in `const s`, far from the JSX. */
function onClassStrings(check) {
  return {
    Literal: (node) => classLists(node).forEach((classes) => check(classes, node)),
    TemplateLiteral: (node) => classLists(node).forEach((classes) => check(classes, node)),
  }
}

// A finger has no hover: `opacity-0 group-hover:opacity-100` leaves an invisible control that still
// takes taps on a touch screen. `hover-reveal` hides only where hovering is possible.
const noHoverOnlyReveal = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow hiding a control behind hover alone; use the hover-reveal utility.' },
    schema: [],
    messages: {
      hoverOnly:
        '`opacity-0` with `{{reveal}}` is invisible on a touch screen and still takes taps. Use the `hover-reveal` utility (with `group` on the row), or `ItemActions` for a row\'s actions.',
    },
  },
  create(context) {
    return onClassStrings((classes, node) => {
      if (!classes.includes('opacity-0')) return
      const reveal = classes.find((cls) => /^(?:group-hover|hover)(?:\/[\w-]+)?:opacity-/.test(cls))
      if (!reveal) return
      // Revealed for a keyboard and a finger too — a deliberate, complete reveal.
      if (classes.some((cls) => /^(?:pointer-coarse|max-md|focus-visible|group-focus-within):opacity-/.test(cls))) return
      context.report({ node, messageId: 'hoverOnly', data: { reveal } })
    })
  },
}

// WCAG 2.4.7 — removing the outline without a replacement leaves a keyboard user with no focus at all.
const FOCUS_REPLACEMENT =
  /^(?:(?:group-|peer-)?focus(?:-visible|-within)?(?:\/[\w-]+)?:|has-\[[^\]]*focus[^\]]*\]:)(?:ring|outline|border|bg|shadow)/

const noBareOutlineNone = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow outline-none without a visible focus style in the same class list.' },
    schema: [],
    messages: {
      bare: '`outline-none` removes the focus ring and nothing here replaces it. Add `focus-visible:ring-2 focus-visible:ring-ring` (`ring-inset` inside a menu or list), or drop `outline-none`.',
    },
  },
  create(context) {
    return onClassStrings((classes, node) => {
      if (!classes.some((cls) => cls === 'outline-none' || cls === 'outline-hidden' || cls === 'focus:outline-none')) return
      if (classes.some((cls) => FOCUS_REPLACEMENT.test(cls) && !/outline-(?:none|hidden)$/.test(cls))) return
      context.report({ node, messageId: 'bare' })
    })
  },
}

// Raw HTML is the one way user- or model-written text becomes script. `Markdown` sanitizes what it renders.
const noRawHtml = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow dangerouslySetInnerHTML; render text through the kit Markdown component.' },
    schema: [],
    messages: {
      rawHtml:
        '`dangerouslySetInnerHTML` injects unsanitized HTML. Render markdown or rich text with `<Markdown content={…} />` from `@internal/ui`, which sanitizes it; sanitize anything else with DOMPurify first and say so in a disable comment.',
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type === 'JSXIdentifier' && node.name.name === 'dangerouslySetInnerHTML') {
          context.report({ node, messageId: 'rawHtml' })
        }
      },
    }
  },
}

export default {
  meta: { name: 'kit' },
  rules: {
    'no-filled-ink-override': noFilledInkOverride,
    'no-hover-only-reveal': noHoverOnlyReveal,
    'no-bare-outline-none': noBareOutlineNone,
    'no-raw-html': noRawHtml,
  },
}
