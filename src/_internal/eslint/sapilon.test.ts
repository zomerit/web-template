import { RuleTester } from 'eslint'
import { afterAll, describe, it } from 'vitest'
import sapilon from './sapilon.js'

const tester = RuleTester as unknown as Record<string, unknown>
tester.afterAll = afterAll
tester.describe = describe
tester.it = it
tester.itOnly = it.only

new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }).run(
  'sapilon/no-root-relative-static-url',
  sapilon.rules['no-root-relative-static-url'],
  {
    valid: [
      "const a = withBase('logo.png')",
      "const a = '/api/files/report.pdf'",
      "const a = '/ws/stream.json'",
      "const a = '/files/photo.png'",
      "const a = 'https://cdn.example.com/logo.png'",
      "const a = '//cdn.example.com/logo.png'",
      "const a = './logo.png'",
      "const a = '/projects/acme'",
      "import x from './x.js'",
      "const a = '/not a path.png'",
      'const a = `${base}logo.png`',
      'const a = `/api/${name}.json`',
      {
        code: '<input placeholder="/social.png" />',
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      },
      "const icons = import.meta.glob('/src/assets/*.svg')",
      { code: "const a = '/sw.js'", filename: 'x.test.ts' },
      { code: "const a = '/favicon.ico'", filename: 'src/generated/sdk.gen.ts' },
    ],
    invalid: [
      { code: "const a = '/logo.png'", errors: [{ messageId: 'rootRelative' }] },
      { code: "const a = '/assets/icon.svg?v=2'", errors: [{ messageId: 'rootRelative' }] },
      { code: "fetch('/version.json')", errors: [{ messageId: 'rootRelative' }] },
      { code: "navigator.serviceWorker.register('/sw.js')", errors: [{ messageId: 'rootRelative' }] },
      { code: 'const a = `/logo.png`', errors: [{ messageId: 'rootRelative' }] },
      { code: 'const a = `/icons/${name}.png`', errors: [{ messageId: 'rootRelative' }] },
    ],
  }
)

new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }).run(
  'sapilon/no-feature-internals',
  sapilon.rules['no-feature-internals'],
  {
    valid: [
      { code: "import { useInvoicesStore } from '@/features/invoices'", filename: '/app/src/app/App.tsx' },
      { code: "import { x } from '@/features/invoices/store'", filename: '/app/src/features/invoices/pages/a/A.tsx' },
      { code: "import { x } from '@/features/invoices/store'", filename: '/app/src/features/tasks/lib/x.test.ts' },
      { code: "import { Card } from '@internal/ui'", filename: '/app/src/features/tasks/pages/a/A.tsx' },
    ],
    invalid: [
      {
        code: "import { x } from '@/features/invoices/store'",
        filename: '/app/src/features/tasks/pages/a/A.tsx',
        errors: [{ messageId: 'internals' }],
      },
      {
        code: "export { x } from '@/features/invoices/lib'",
        filename: '/app/src/app/App.tsx',
        errors: [{ messageId: 'internals' }],
      },
      {
        code: "const page = import('@/features/invoices/pages/invoices/Invoices')",
        filename: '/app/src/app/App.tsx',
        errors: [{ messageId: 'internals' }],
      },
    ],
  }
)

new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }).run(
  'sapilon/lazy-routes',
  sapilon.rules['lazy-routes'],
  {
    valid: [
      { code: "import { HomePage } from '@/features/home'", filename: '/app/src/app/App.tsx' },
      {
        code: "import { HomePage, useHomeStore } from '@/features/home'\nconst InvoicesPage = lazyPage(() => import('@/features/invoices'), 'InvoicesPage')",
        filename: '/app/src/app/App.tsx',
      },
      {
        code: "import { HomePage } from '@/features/home'\nimport { InvoicesPage } from '@/features/invoices'",
        filename: '/app/src/features/shell/Shell.tsx',
      },
      {
        code: "import { Layout } from '@/components/layout'\nimport { NotFoundPage } from '@internal/components'",
        filename: '/app/src/app/App.tsx',
      },
    ],
    invalid: [
      {
        code: "import { HomePage } from '@/features/home'\nimport { InvoicesPage, TasksPage } from '@/features/invoices'",
        filename: '/app/src/app/App.tsx',
        errors: [{ messageId: 'staticPage' }, { messageId: 'staticPage' }],
      },
    ],
  }
)
