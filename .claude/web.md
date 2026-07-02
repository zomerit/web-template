# Web conventions (shared / boilerplate)

> Normative rules. Rationale lives in the RFCs: `docs/rfc/0011` (layout, features, barrels,
> Zustand, page shell), `0008` (Radix), `0009` (Tailwind), `0010` (styling/theming),
> `0015`–`0023`/`0031` (ui-kit component vocabulary). Read the relevant RFC before reimplementing
> a primitive's behaviour.

## Stack

- **React 19** + **TypeScript** + **Vite 8**
- **Tailwind CSS v4** via `@tailwindcss/vite` — no `tailwind.config.js`, configured in CSS only
- **Radix UI** primitives for all interactive/accessible components
- **React Router v7** for routing
- `clsx` + `tailwind-merge` via a shared `cn` utility
- **React Compiler** — do **not** use `useMemo`, `useCallback`, or `React.memo`. The compiler memoizes automatically; manual memoization produces warnings.

---

## File structure

### Naming conventions

- **Folders** → kebab-case (`components/layout`, `features/dashboard`)
- **Files exporting a React component or context** → PascalCase matching the export (`Dashboard.tsx`, `ThemeContext.tsx`)
- **Everything else** (utilities, hooks, constants, types, config) → kebab-case (`cn.ts`, `use-theme.ts`)
- **Never** use `index.tsx` — import named files directly.

### Splitting large components

Split a component into a folder named after it (kebab-case) when it has **multiple distinct UI regions _or_ sub-components needing independent props/state** — not by line count alone.

```
components/database-panel/
  DatabasePanel.tsx     ← main export (unchanged public API)
  PanelHeader.tsx       ← private sub-component
  SchemaTree.tsx        ← private sub-component
```

- No `index.tsx`: `import { DatabasePanel } from './database-panel/DatabasePanel'`.
- Sub-components are private unless reused; if one grows, nest deeper or promote to `components/` (cross-feature) or `features/X/components/` (feature-scoped).
- Start as a single file; split only when it helps.

### Top-level source layout

```
src/
  _internal/   ← ui-kit layer (framework-owned — do not edit): ui/ (Radix wrappers), lib/, styles/
  core/        ← app wiring you DO edit: App.tsx (routes), i18n.ts
  features/    ← one folder per feature domain
  components/  ← shared UI (no feature dependency), incl. layout/
  styles/      ← project entry; imports _internal then overrides
  types/       ← shared TS interfaces
  contexts/    ← shared React contexts
  main.tsx
```

`_internal/` = ui-kit shared across every fork; treat as a black box, consume don't edit. `core/` = app wiring (routes, app-wide i18n) you are expected to edit.

### Path aliases

| Alias        | Resolves to      |
| ------------ | ---------------- |
| `@/`         | `src/`           |
| `@internal/` | `src/_internal/` |

Always use aliases for cross-folder imports; never `@/_internal/` (use `@internal/`); never deep relative paths (`../../..`).

```ts
import { cn } from '@/lib'
import { Button } from '@internal/ui'
import { DashboardPage } from '@/features/dashboard'
```

---

## `_internal` — the ui-kit layer

Framework-owned: Radix wrappers, utilities, design tokens, base styles.

- **Consume, don't edit** — import from `@internal/ui`, `@internal/lib`, etc.
- **Override at project level** — CSS: imports in `src/styles/index.css` after the `_internal` block. Components: shadow/wrap in `src/components/`.
- **New primitives go here only if every fork needs them**; otherwise `src/features/<name>/` or `src/components/`.

### Compose from ui-kit primitives — don't hand-roll

When writing or cleaning a page/panel, build from `@internal/ui` primitives — the kit is a closed, token-bound vocabulary; using it is what keeps surfaces consistent and on-theme. A raw `<table>`/`<input>`/`<select>`, ad-hoc flex/grid `div`s, or `text-[15px]`/`text-zinc-500` where a primitive exists is a defect to fix.

**Most important when generating a page** — that's where divergence enters. Open a sibling feature's page and mirror how it uses `<Page>`, `Text`/`Heading` (semantic `role`), layout primitives, and data/input components. Default to primitive + existing pattern; fall back to `const s` Tailwind only for what no primitive covers.

Every routed page renders through the shared `<Page>` layout element from `@internal/components/layout` — pass title, breadcrumbs, and page-level actions to `<Page>`. Use `PageHeader`/`Main` directly only inside layout primitives or when implementing `<Page>`.

**Refactor trigger:** when you touch a page that hand-rolls any of the below, replace it with the primitive.

| Intent                                                                       | Use                                                              | RFC  |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---- |
| A full data grid (sort, filter bar, pagination, column show/hide, selection) | `DataTable`                                                      | 0015 |
| A plain styled table (not a full grid)                                       | `Table`                                                          | 0022 |
| Any dropdown / single- or multi-select / filter select                       | `Select`                                                         | 0016 |
| A free-type text field, search box, filter input                             | `InputText`                                                      | 0018 |
| A numeric field (range, step, integer/float)                                 | `InputNumber`                                                    | 0019 |
| A date / date-time field, or a calendar                                      | `InputDate` / `DatePicker`                                       | 0017 |
| Layout _inside_ the page (stacks, rows, card grids, spacing)                 | `Box` / `Flex` / `Grid` / `Section` / `Container`                | 0020 |
| Any text or heading                                                          | `Text` / `Heading`                                               | 0021 |
| Status pill, content card, image bleed, progress, loading                    | `Badge` / `Card` / `Inset` / `Progress` / `Spinner` / `Skeleton` | 0022 |
| Grouped controls (radios, checkbox group, segmented toggle)                  | `RadioGroup` / `CheckboxGroup` / `SegmentedControl`              | 0022 |
| An object-editing form (create/edit dialog, settings page, profile)          | `Form` (schema-driven, takes `Field<T>[]`)                       | 0023 |
| A read-only object display (detail panel, summary view)                      | `ObjectViewer` (same `Field<T>[]` schema as `Form`)              | 0023 |

These share a `size` / `radius` / `clearable` / tint prop vocabulary (0016–0022). Layout (0020) and typography (0021/0031) primitives are closed-enum (`gap="4"`, `role="body"`) so layout lands on the grid by construction — prefer them over `const s`. `Text`/`Heading` take no `size`; pick visual style via semantic `role` (`display` | `title` | `heading` | `subheading` | `body` | `label` | `caption` | `footnote`), which bakes in size + line-height + weight.

### Icons

Render icons via `<Icon>` from `@internal/ui` with an icon constant as `icon` — never render an icon as JSX directly.

```tsx
import { Icon } from '@internal/ui'
import { Storage } from '@/icons'

<Icon icon={Storage} size="sm" className="text-muted-foreground" />   // ✅
<Storage size={15} />                                                  // ❌
```

- **Import all icons from `@/icons`** (`src/icons.ts`) — the project registry (Material Symbols rounded W400, inlined; no runtime package; each a tree-shakeable named export). Never import from `@internal/ui/icons` (the kit's private set) in feature code.
- **Adding an icon:** import it from `@/icons`, then run `npm run icons:generate` (from `web-project/`). It scans usage and regenerates both `src/icons.ts` and the kit's `icons.ts` — never hand-edit either. The name must exist in Material Symbols (rounded).
- `size`: `'xs'` (12) | `'sm'` (16) | `'md'` (20, default) | `'lg'` (24) | `'xl'` (32), or a raw px number.
- For interactive icons, wrap in a `<button>` rather than `onClick` on the icon.

### Dark mode

Class-based (`@custom-variant dark (&:where(.dark, .dark *))` in `src/styles/index.css`). `ThemeContext` toggles `dark` on `<html>`, persists to `localStorage`, defaults from `prefers-color-scheme`.

**Style with semantic tokens, not raw palette + `dark:` pairs** — tokens flip per mode automatically from the theme file.

| Raw palette (avoid)                       | Semantic token (use)                               |
| ----------------------------------------- | -------------------------------------------------- |
| `bg-white dark:bg-zinc-900`               | `bg-surface`                                       |
| `bg-zinc-100 dark:bg-zinc-800`            | `bg-muted`                                         |
| `text-zinc-900 dark:text-zinc-50`         | `text-foreground`                                  |
| `text-zinc-500` / `text-zinc-400` (muted) | `text-muted-foreground` / `text-subtle-foreground` |
| `border-zinc-200 dark:border-zinc-800`    | `border-border`                                    |
| `bg-blue-500 text-white`                  | `bg-primary text-primary-foreground`               |
| `text-emerald-500` / `text-red-500`       | `text-success` / `text-destructive`                |

Raw palette + explicit `dark:` pairs are the exception, for genuinely one-off non-themed colors no token covers — and must still carry the `dark:` variant.

### `type` vs `interface`

Use `type` for all feature code (object shapes, unions, store state). Reserve `interface` for `_internal` (props that `extends ComponentPropsWithoutRef<...>`) — so `interface` reliably signals a primitive wrapper.

---

## Features

A **feature** is a vertical slice of the product, visible as a folder (`src/features/<name>/`) and a URL segment (`/<name>`, `/api/<name>`). It owns its pages, i18n, state (Zustand), lib (utilities), and types.

### When to introduce a new feature

**If two or more are true, it's a feature**; if only one, it belongs inside an existing feature or in `src/components/`:

- distinct backend entity with CRUD (`POST/GET/GET :id/PATCH/DELETE /api/<name>`)
- a top-level nav item
- its own pages (list / detail / create-edit)
- its own i18n namespace
- its own client state (Zustand store)
- a non-technical user would name it as a thing the product "has"

**Rule of thumb:** if you'd say "this **is** a Foo" (noun) → feature. If "this **adjusts** Foo" or "is used **by** Foo" → inside an existing feature or shared code. (E.g. a date-range picker → `components/`; "show last login on profile" → existing feature; dark-mode toggle → `core/`.)

### Feature anatomy

```
features/invoices/
  pages/
    invoices/Invoices.tsx              ← list page (folder kebab, file PascalCase)
    invoice-detail/InvoiceDetail.tsx   ← detail/edit page
  components/        ← sub-components used only inside this feature
  lib/               ← one file per utility function + index.ts barrel
  i18n/              ← en.json, fa.json
  store.ts           ← Zustand store(s)
  types.ts           ← Invoice, InvoiceStatus, ...
  constants.ts       ← STATUS_STYLES, BREADCRUMBS, defaults
  index.ts           ← public API barrel
```

- **Pages:** always `pages/<page-name>/<PageName>.tsx` — never directly under `pages/`.
- **lib:** one function per kebab-case file, re-exported from `lib/index.ts`; pages/store import from `./lib`, never individual files. No flat `actions.ts`.
- **By need, not ceremony** — no `store.ts`/`lib/` if the feature doesn't need them; no empty placeholders.

### The barrel (`index.ts`) is the public API

The only entry point other features and `core/` may import from; anything not re-exported is private.

```ts
export { Invoices as InvoicesPage } from './pages/invoices/Invoices'
export { useInvoicesStore } from './store'
export type { Invoice, InvoiceStatus } from './types'
```

- Consumers import only from the barrel; never reach into internals (`@/features/invoices/store` ❌).
- Features never import another feature's internals — only its barrel. To share, promote to `src/components/`, `src/types/`, or `_internal/`.

### State management — Zustand

One `store.ts` per feature that needs state; no global store. Hook `use<Name>Store`, state type `<Name>State`. Shape: data fields, then `loading`/`error`, then actions.

```ts
type InvoiceState = {
  invoices: Invoice[]
  loading: boolean
  error: string | null
  invoicesLoaded: (invoices: Invoice[]) => void // direct-update setter (e.g. websocket push)
  init: () => Promise<void>
}

export const useInvoiceStore = create<InvoiceState>((set, get) => ({
  invoices: [],
  loading: false,
  error: null,
  invoicesLoaded: (invoices) => set({ invoices }),
  init: async () => {
    if (get().loading) return // guard duplicate calls
    set({ loading: true, error: null })
    try {
      const { data, error: err } = await apiGetInvoices()
      if (err) {
        set({ error: String(err) })
        return
      }
      set({ invoices: data ?? [] })
    } catch (e) {
      set({ error: String(e) })
    } finally {
      set({ loading: false })
    }
  },
}))
```

- **Consume with a selector:** `useInvoiceStore((s) => s.invoices)` — avoids over-rendering.
- **Outside React:** `useInvoiceStore.getState()` from `lib/` or non-component handlers.
- State + actions together in `store.ts` (don't split). `lib/` must not import the store — the store calls `lib/`, passing data in and out. Derived values go in selectors or `lib/`, not extra state fields.

---

## Layout & styling

### Shared layout components

`components/layout/`: `Layout.tsx` (shell: Sidebar + AppBar + content), `Sidebar.tsx`, `AppBar.tsx`, `Brand.tsx`, `PageHeader.tsx`, `Main.tsx`, `Aside.tsx`.

### Page layout pattern

```tsx
export function FooPage() {
  return (
    <div className={s.root}>
      {' '}
      {/* flex flex-col gap-5 h-full */}
      <PageHeader title="..." breadcrumbs={BREADCRUMBS} />
      <div className={s.body}>
        {' '}
        {/* flex gap-5 flex-1 min-h-0 */}
        <Main>{/* content */}</Main>
        <Aside /> {/* optional — omit on full-width */}
      </div>
    </div>
  )
}
```

**Padding is on by default.** `Main`, `Sidebar`, `Aside`, and `Page` apply standard inset by default — don't add `padded` or inline `px-*`. Pass **`flush`** only for edge-to-edge content (chat, canvas, full-bleed). `Aside`'s equivalent is `setAsideFlush(true)`; `Main`'s `fill` bypasses the scroll area for panels that manage their own layout.

### Sidebar

- `bg-surface-sunken`, `border-r border-border` in light, borderless in dark.
- Collapses to icon-only (`w-14`) — show `Tooltip` with label when collapsed.
- Active nav item: `bg-primary text-primary-foreground` (both modes); uses `NavLink` `isActive`.

### `const s` styling

All Tailwind class strings live in a `const s` object at the top of the file (never inline in feature/layout JSX). Group by UI region with nested objects mirroring the DOM — one level per region, two when a region has sub-elements with variants (`menu → wrap/trigger`).

```ts
const s = {
  root: 'flex flex-col gap-5 h-full',
  stat: {
    card: 'bg-surface border border-border rounded-lg px-5 py-4',
    change: (positive: boolean) => cn('text-xs font-medium mb-0.5', positive ? 'text-success' : 'text-destructive'),
  },
}
```

- Extract when long or conditional; short static strings (`cn('shrink-0', className)`) and `_internal/ui/` primitives can stay inline.
- Put `cn` for predictable variants **inside** `s` (`s.stat.change(positive)`) — never `cn(s.key, extra)` at the call site.
- Never create a separate `.css` or `styles.ts` file.
- Variant maps (status colors) stay as typed `Record<Union, string>` in `constants.ts`, using `-subtle` token families; fixed domain palettes no token covers use the topic primitives in `_internal/styles/primitives.css` (RFC 0010 §4.1) — never ad-hoc inline colors.

---

## Adding a new feature

After confirming the "When to introduce a feature" criteria:

1. Create `src/features/<name>/` with what it needs — minimum `pages/<Name>/<Name>.tsx`, `types.ts`, `index.ts`. Add `store.ts`, `lib/`, `i18n/`, `constants.ts`, `components/` as required. No flat `actions.ts`.
2. Export pages and public types/stores from `index.ts`.
3. Add a route in `core/App.tsx` (import from the barrel only).
4. Add a nav item to `NAV_ITEMS` in `src/components/layout/Sidebar.tsx`.
5. Register the i18n namespace in `core/i18n.ts` if it has translations.
6. Keep feature types in the feature's `types.ts` — never in `src/types/`.

Otherwise add to an existing feature, or to `src/components/` / `src/_internal/` if cross-cutting.

---

## Testing (RFC 0039)

- **Unit tests** cover `lib/` functions, colocated by the feature-keyed path convention:
  `src/features/<name>/lib/<fn>.test.ts`, run with `npm test` (vitest, node environment).
  Pure logic only — formatting, calculations, parsers, store-free helpers.
- **No component tests** in this layer for now: user-visible behaviour is covered by the
  workspace's Playwright e2e suite (`e2e/<feature>/*.spec.ts` at the workspace root).
- When you edit a feature that has tests, leave them green — run `npm test` for that
  feature before finishing the turn.
