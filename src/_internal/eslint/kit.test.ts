import { RuleTester } from 'eslint'
import { afterAll, describe, it } from 'vitest'
import kit from './kit.js'

const tester = RuleTester as unknown as Record<string, unknown>
tester.afterAll = afterAll
tester.describe = describe
tester.it = it
tester.itOnly = it.only

const jsx = { ecmaVersion: 2022, sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } } as const

new RuleTester({ languageOptions: jsx }).run('kit/no-hover-only-reveal', kit.rules['no-hover-only-reveal'], {
  valid: [
    "const s = { more: 'hover-reveal shrink-0' }",
    "const s = { more: 'opacity-0 transition-opacity' }",
    "const s = { more: 'opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100' }",
    "const s = { more: 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100' }",
  ],
  invalid: [
    { code: "const s = { more: 'opacity-0 group-hover:opacity-100' }", errors: [{ messageId: 'hoverOnly' }] },
    { code: "const s = { more: 'opacity-0 group-hover/row:opacity-100' }", errors: [{ messageId: 'hoverOnly' }] },
    { code: 'const s = `opacity-0 hover:opacity-70 ${extra}`', errors: [{ messageId: 'hoverOnly' }] },
    { code: '<button className="opacity-0 group-hover:opacity-100" />', errors: [{ messageId: 'hoverOnly' }] },
  ],
})

new RuleTester({ languageOptions: jsx }).run('kit/no-bare-outline-none', kit.rules['no-bare-outline-none'], {
  valid: [
    "const s = 'outline-none focus-visible:ring-2 focus-visible:ring-ring'",
    "const s = 'outline-none focus-within:ring-2'",
    "const s = 'outline-hidden focus-visible:outline-2'",
    "const s = 'border border-input'",
  ],
  invalid: [
    { code: "const s = 'w-full bg-transparent outline-none'", errors: [{ messageId: 'bare' }] },
    { code: "const s = 'focus:outline-none px-2'", errors: [{ messageId: 'bare' }] },
    { code: "const s = 'outline-none hover:ring-2'", errors: [{ messageId: 'bare' }] },
  ],
})

new RuleTester({ languageOptions: jsx }).run('kit/no-raw-html', kit.rules['no-raw-html'], {
  valid: ['<Markdown content={text} />', '<div title="dangerouslySetInnerHTML" />'],
  invalid: [{ code: '<div dangerouslySetInnerHTML={{ __html: html }} />', errors: [{ messageId: 'rawHtml' }] }],
})

new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }).run(
  'kit/no-raw-layer',
  kit.rules['no-raw-layer'],
  {
    valid: [
      "const s = { panel: 'fixed inset-0 z-modal bg-surface' }",
      "const s = 'relative z-raised'",
      "const s = 'focus:z-skip-link'",
      "const n = 'size-50 gap-50'",
      'const s = `z-popover ${x}`',
    ],
    invalid: [
      { code: "const s = { panel: 'fixed inset-0 z-50 bg-surface' }", errors: [{ messageId: 'raw' }] },
      { code: "const s = 'absolute z-[70]'", errors: [{ messageId: 'raw' }] },
      { code: "const s = 'md:z-10'", errors: [{ messageId: 'raw' }] },
      { code: 'const s = `fixed ${x} z-40`', errors: [{ messageId: 'raw' }] },
    ],
  }
)

new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }).run(
  'kit/no-physical-side',
  kit.rules['no-physical-side'],
  {
    valid: [
      "const s = 'ms-2 pe-4 start-0 end-3 border-s text-start rounded-s-lg'",
      "const s = 'fixed left-1/2 -translate-x-1/2'",
      "const s = 'rounded-lg text-lg border-ring pre-wrap pt-2 pb-4'",
      "const s = 'md:ps-4 hover:border-e'",
      "const label = 'Turn left at the corner'",
      "const hint = 'Then right-click the file'",
      "const reason = 'left-behind'",
    ],
    invalid: [
      { code: "const s = 'ml-2'", errors: [{ messageId: 'physical' }] },
      { code: "const s = 'md:pr-4'", errors: [{ messageId: 'physical' }] },
      { code: "const s = 'absolute right-0'", errors: [{ messageId: 'physical' }] },
      { code: "const s = 'border-l border-border'", errors: [{ messageId: 'physical' }] },
      { code: "const s = 'text-right'", errors: [{ messageId: 'physical' }] },
      { code: "const s = 'rounded-tl-md'", errors: [{ messageId: 'physical' }] },
      { code: "const s = '-ml-1.5'", errors: [{ messageId: 'physical' }] },
      { code: 'const s = `${x} left-4`', errors: [{ messageId: 'physical' }] },
      { code: "const s = 'right-px left-full'", errors: [{ messageId: 'physical' }] },
      { code: "const s = '-right-0.5'", errors: [{ messageId: 'physical' }] },
      { code: "const s = 'left-[3px]'", errors: [{ messageId: 'physical' }] },
    ],
  }
)
