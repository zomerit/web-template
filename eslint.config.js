import js from '@eslint/js'
import unusedImports from 'eslint-plugin-unused-imports'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import kit from './src/_internal/eslint/kit.js'
import sapilon from './src/_internal/eslint/sapilon.js'
import sonar from './src/_internal/eslint/sonar.js'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: { 'unused-imports': unusedImports, kit, sapilon },
    rules: {
      // A `className` colour on a primitive that paints its own fill (`<Button variant="solid"
      // |"destructive">`, `AlertDialogAction`) silently *replaces* the kit's ink — `cn` is
      // tailwind-merge — so the label ends up on an unchecked background (`text-destructive` on
      // `bg-destructive` is red-on-red). Transparent variants (ghost/outline/unstyled) are exempt.
      'kit/no-filled-ink-override': 'error',
      // The app may be served under a path (RFC 0117): its own static files resolve with `withBase()`,
      // never from `/`. `/api`, `/ws` and `/files` stay absolute.
      'sapilon/no-root-relative-static-url': 'error',
      // The conventions' "never" rules that a machine can check. Warnings, so Checkup reports them
      // as findings (like the Sonar rules) and existing code is fixed as it is touched.
      'kit/no-hover-only-reveal': 'warn',
      'kit/no-bare-outline-none': 'warn',
      'kit/no-raw-html': 'warn',
      'sapilon/no-feature-internals': 'warn',
      // `@typescript-eslint/no-unused-vars` has no fixer, so an unused import can only ever be
      // reported. `unused-imports` splits it in two: a fixable import half that `eslint --fix`
      // (run by lint-staged on pre-commit) deletes on its own, and a var half that keeps the
      // same options and stays report-only — deleting a variable is never safe to automate.
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_|^err(or)?$',
          varsIgnorePattern: '^_',
        },
      ],
      // `_internal` uses `catch {}` for best-effort localStorage access; without this the
      // template lints red out of the box.
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // The kit removes the outline on purpose in places a call site should not (a panel that takes
    // focus programmatically, an input whose wrapper draws the ring), and holds the sanitized uses
    // of raw HTML.
    files: ['src/_internal/**'],
    rules: { 'kit/no-bare-outline-none': 'off', 'kit/no-raw-html': 'off' },
  },
  // SonarSource's bug and security rules, all as warnings (see the file) — Checkup reports
  // them as findings you can fix or waive; they never fail a build or block a commit.
  ...sonar,
])
