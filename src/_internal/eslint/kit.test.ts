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
