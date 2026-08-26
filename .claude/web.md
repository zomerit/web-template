# Web conventions (shared / boilerplate)

> Normative rules; rationale lives in the RFCs — `docs/rfc/0011` (layout, features, barrels, Zustand, page shell), `0008` (Radix), `0009` (Tailwind), `0010` (styling/theming), `0015`–`0023`/`0031` (ui-kit vocabulary). Read the relevant RFC before reimplementing a primitive's behaviour.

## Stack

- **React 19** + **TypeScript** + **Vite 8**, **React Router v7**
- **Tailwind CSS v4** via `@tailwindcss/vite` — no `tailwind.config.js`; configured in CSS only
- **Radix UI** primitives for all interactive/accessible components; `clsx` + `tailwind-merge` via shared `cn`
- **React Compiler** — never use `useMemo`, `useCallback`, or `React.memo`; the compiler memoizes automatically.

## File structure

**Naming:** folders kebab-case; files exporting a React component/context PascalCase matching the export (`Dashboard.tsx`); everything else kebab-case (`use-theme.ts`). **Never `index.tsx`** — import named files directly.

**Splitting large components:** split into a kebab-case folder named after the component when it has multiple distinct UI regions _or_ sub-components needing independent props/state — not line count alone. Main export keeps its file (`database-panel/DatabasePanel.tsx`), sub-components sit beside it as private files. Start as one file; promote a sub-component to `components/` (cross-feature) or `features/X/components/` (feature-scoped) only when reused. **Review trigger:** any React file over **250 lines** with a separable sub-section must be split — flag and break it out.

**Pages too:** break large pages into sibling files in `pages/<page-name>/` (e.g. `pages/experts/Experts.tsx` + `ExpertCard.tsx`) — not a `components/` folder. Move a part to `features/<name>/components/` only when shared by more than one page. Moved siblings import `../../lib` / `../../store` / `../../types`; siblings stay `./Sibling`.

### Top-level source layout

```
src/
  _internal/   ← ui-kit layer (framework-owned — consume, don't edit): ui/, lib/, styles/
  core/        ← app wiring you DO edit: App.tsx (routes), i18n.ts
  features/    ← one folder per feature domain
  components/  ← shared UI (no feature dependency), incl. layout/
  styles/      ← project entry; imports _internal then overrides
  types/       ← shared TS interfaces
  contexts/    ← shared React contexts
  main.tsx
```

### Path aliases

`@/` → `src/`, `@internal/` → `src/_internal/`. Always use aliases for cross-folder imports; never `@/_internal/`; never deep relative paths (`../../..`).

## `_internal` — the ui-kit layer

- **Consume, don't edit** — import from `@internal/ui`, `@internal/lib`, etc.
- **Override at project level** — CSS: imports in `src/styles/index.css` after the `_internal` block; components: shadow/wrap in `src/components/`.
- **Never copy an `_internal` hook into project code to extend it** — "shadow/wrap" applies to visual components only, not stateful layout hooks (`useLayout`, `useAsideContent`, `useSidebarContent`, …); a forked copy fights the original over shared layout state. The aside is driven **only** via `useAsideContent(content, onClose?)` from `@internal/components`: pass `selected ? <Panel … /> : null` (the aside is open exactly while content is non-null) and use `onClose` to clear the caller's selection when the user dismisses the panel. If a primitive genuinely lacks a capability, flag the gap instead of forking.
- New primitives go in `_internal` only if every fork needs them; otherwise `src/features/<name>/` or `src/components/`.

### Compose from ui-kit primitives — don't hand-roll

Build pages/panels from `@internal/ui` primitives. A raw `<table>`/`<input>`/`<select>`, ad-hoc flex/grid `div`s, or `text-[15px]`/`text-zinc-500` where a primitive exists is a defect. When generating a page, open a sibling feature's page and mirror its use of `<Page>`, `Text`/`Heading` (semantic `role`), layout, and data/input primitives. `const s` Tailwind is the **last resort for visual details no primitive covers** (one-off color, `truncate`, hover transition) — **never for layout, spacing, or structure**, which `Grid`/`Flex`/`Box`/`Section`/`Card` own. A generated page whose `const s` is full of `flex`/`grid`/`gap`/`px`/`py` classes is not finished — get this right on the **first** pass.

```tsx
<Grid columns={{ initial: '2', sm: '4' }} gap="4">
  <Card size="3">
    <Flex direction="column" gap="1">
      <Text role="display" className="tabular-nums">
        {total}
      </Text>
      <Text role="caption" className="text-muted-foreground">
        Total
      </Text>
    </Flex>
  </Card>
</Grid>
```

The only Tailwind left is `tabular-nums` and a muted token; all structure, sizing, and spacing is primitives.

Every routed page renders through the shared `<Page>` from `@internal/components/layout` — pass title, breadcrumbs, and page-level actions to it. Use `PageHeader`/`Main` directly only inside layout primitives or when implementing `<Page>`.

**Refactor trigger:** when you touch a page that hand-rolls any of the below, replace it with the primitive.

| Intent                                                        | Use                                                              | RFC  |
| ------------------------------------------------------------- | ---------------------------------------------------------------- | ---- |
| Full data grid (sort, filter, pagination, columns, selection) | `DataTable`                                                      | 0015 |
| Plain styled table                                            | `Table`                                                          | 0022 |
| Any dropdown / single- or multi-select                        | `Select`                                                         | 0016 |
| Free-type text field, search box, filter input                | `InputText`                                                      | 0018 |
| Numeric field (range, step, integer/float)                    | `InputNumber`                                                    | 0019 |
| Date / date-time field, calendar                              | `InputDate` / `DatePicker`                                       | 0017 |
| Layout inside the page (stacks, rows, card grids, spacing)    | `Box` / `Flex` / `Grid` / `Section` / `Container`                | 0020 |
| Any text or heading                                           | `Text` / `Heading`                                               | 0021 |
| Status pill, card, image bleed, progress, loading             | `Badge` / `Card` / `Inset` / `Progress` / `Spinner` / `Skeleton` | 0022 |
| Grouped controls (radios, checkbox group, segmented toggle)   | `RadioGroup` / `CheckboxGroup` / `SegmentedControl`              | 0022 |
| Object-editing form (create/edit dialog, settings, profile)   | `Form` (schema-driven, takes `Field<T>[]`)                       | 0023 |
| Read-only object display (detail panel, summary)              | `ObjectViewer` (same `Field<T>[]` schema as `Form`)              | 0023 |

These share a `size` / `radius` / `clearable` / tint prop vocabulary (0016–0022). Layout (0020) and typography (0021/0031) primitives are closed-enum (`gap="4"`, `role="body"`) — prefer them over `const s`. `Text`/`Heading` take no `size`; pick visual style via semantic `role` (`display` | `title` | `heading` | `subheading` | `body` | `label` | `caption` | `footnote`).

### Icons

Render via `<Icon icon={Storage} size="sm" />` from `@internal/ui` with an icon constant — never render an icon as JSX directly (`<Storage size={15} />` ❌).

- **Import all icons from `@/icons`** (`src/icons.ts` — Material Symbols rounded W400, inlined, tree-shakeable). Never import from `@internal/ui/icons` in feature code.
- **Adding an icon:** import it from `@/icons`, then run `npm run icons:generate` (from `web-studio/`) — regenerates both registries; never hand-edit either, and never hand-write an SVG `path` (a wrong path still typechecks and still renders — it just draws the wrong glyph). Name must exist in Material Symbols (rounded); if it doesn't, the generator fails and names the offender. A `PostToolUse` hook (`.claude/hooks/icons.sh`) re-runs the generator after any edit that touches the registries or an icon import, so the paths are always the real ones.
- `size`: `'xs'` (12) | `'sm'` (16) | `'md'` (20, default) | `'lg'` (24) | `'xl'` (32), or raw px.
- Interactive icons: wrap in a `<button>`, no `onClick` on the icon.

### Dark mode

Class-based (`@custom-variant dark` in `src/styles/index.css`); `ThemeContext` toggles `dark` on `<html>`, persists to `localStorage`, defaults from `prefers-color-scheme`.

**Style with semantic tokens, not raw palette + `dark:` pairs** — tokens flip per mode automatically:

| Raw palette (avoid)                       | Semantic token (use)                               |
| ----------------------------------------- | -------------------------------------------------- |
| `bg-white dark:bg-zinc-900`               | `bg-surface`                                       |
| `bg-zinc-100 dark:bg-zinc-800`            | `bg-muted`                                         |
| `text-zinc-900 dark:text-zinc-50`         | `text-foreground`                                  |
| `text-zinc-500` / `text-zinc-400` (muted) | `text-muted-foreground` / `text-subtle-foreground` |
| `border-zinc-200 dark:border-zinc-800`    | `border-border`                                    |
| `bg-blue-500 text-white`                  | `bg-primary text-primary-foreground`               |
| `text-emerald-500` / `text-red-500`       | `text-success` / `text-destructive`                |

Raw palette is the exception for genuinely one-off non-themed colors — and must still carry the `dark:` variant.

### Theming — override tokens at project level

Token **values** are defined in `src/_internal/styles/themes/light.css` and `dark.css`. Those are framework defaults: read them for the token names and groups, **never edit them to retheme**. A retheme is always a project-level override appended to `src/styles/index.css`, below the `project overrides` line — same selector, same specificity, later in the cascade, so it wins:

```css
/* project overrides */
:root {
  --color-surface-sunken: var(--color-neutral-50);
  --color-foreground: var(--color-neutral-900);
  --color-border: var(--color-neutral-200);
}
.dark {
  --color-surface-sunken: var(--color-neutral-950);
  --color-foreground: var(--color-neutral-50);
  --color-border: var(--color-neutral-800);
}
```

Primary/ring follow the **brand ramp**, so the accent color is one override — redefine `--color-brand-50…950` in an `@theme { … }` block rather than repointing `--color-primary-*`:

```css
@theme {
  --color-brand-600: var(--color-orange-600);
  /* …the rest of the 50…950 stops */
}
```

Token **names** never change — only values. A new token name has to be registered in the framework's `tokens.css`, so reuse an existing token instead.

### `type` vs `interface`

`type` for all feature code. `interface` reserved for `_internal` (props `extends ComponentPropsWithoutRef<...>`) — so `interface` signals a primitive wrapper.

## Features

A **feature** is a vertical slice: a folder (`src/features/<name>/`) and a URL segment (`/<name>`, `/api/<name>`) owning its pages, i18n, Zustand state, lib, and types.

**When to introduce one — two or more true → feature**; only one → inside an existing feature or `src/components/`:

- distinct backend entity with CRUD (`/api/<name>`)
- a top-level nav item
- its own pages (list / detail / create-edit)
- its own i18n namespace
- its own Zustand store
- a non-technical user would name it as a thing the product "has"

**Rule of thumb:** "this **is** a Foo" (noun) → feature; "this **adjusts** / is used **by** Foo" → existing feature or shared code (date-range picker → `components/`; dark-mode toggle → `core/`).

### Feature anatomy

```
features/invoices/
  pages/
    invoices/Invoices.tsx              ← list page (folder kebab, file PascalCase)
    invoice-detail/InvoiceDetail.tsx   ← detail/edit page
  components/        ← used only inside this feature
  lib/               ← one file per utility function + index.ts barrel
  i18n/              ← en.json, fa.json
  store.ts           ← Zustand store(s)
  types.ts
  constants.ts       ← STATUS_STYLES, BREADCRUMBS, defaults
  index.ts           ← public API barrel
```

- **Pages:** always `pages/<page-name>/<PageName>.tsx` — never directly under `pages/`.
- **lib:** one function per kebab-case file, re-exported from `lib/index.ts`; import from `./lib`, never individual files. No flat `actions.ts`.
- **By need, not ceremony** — no empty placeholders.

### The barrel (`index.ts`) is the public API

The only entry point other features and `core/` may import from; anything not re-exported is private.

```ts
export { Invoices as InvoicesPage } from './pages/invoices/Invoices'
export { useInvoicesStore } from './store'
export type { Invoice, InvoiceStatus } from './types'
```

Never reach into internals (`@/features/invoices/store` ❌). To share across features, promote to `src/components/`, `src/types/`, or `_internal/`.

### State management — Zustand

One `store.ts` per feature that needs state; no global store. Hook `use<Name>Store`, state type `<Name>State`. Shape: data fields, then `loading`/`error`, then actions (direct-update setters like `invoicesLoaded` + async actions).

```ts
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
      if (err) return set({ error: String(err) })
      set({ invoices: data ?? [] })
    } catch (e) {
      set({ error: String(e) })
    } finally {
      set({ loading: false })
    }
  },
}))
```

- **Consume with a selector:** `useInvoiceStore((s) => s.invoices)`. Outside React: `useInvoiceStore.getState()`.
- State + actions together in `store.ts`. `lib/` must not import the store — the store calls `lib/`. Derived values go in selectors or `lib/`, not extra state fields.

## Layout & styling

**Shared layout components** in `components/layout/`: `Layout.tsx` (Sidebar + AppBar + content), `Sidebar.tsx`, `AppBar.tsx`, `Brand.tsx`, `PageHeader.tsx`, `Main.tsx`, `Aside.tsx`.

**Page layout pattern:** root `flex flex-col gap-5 h-full` → `PageHeader` (title, breadcrumbs) → body `flex gap-5 flex-1 min-h-0` containing `<Main>` and optional `<Aside>`.

**Padding is on by default** on `Main`, `Sidebar`, `Aside`, `Page` — don't add `padded` or inline `px-*`. Pass **`flush`** only for edge-to-edge content (chat, canvas); `Aside`'s equivalent is `setAsideFlush(true)`; `Main`'s `fill` bypasses the scroll area for panels managing their own layout.

**Sidebar:** `bg-surface-sunken`, `border-r border-border` in light (borderless dark); collapses to icon-only (`w-14`) with `Tooltip` labels; active nav item `bg-primary text-primary-foreground` via `NavLink` `isActive`.

**App chrome is not page content.** The nav sidebar, app bar, brand, and user menu belong to the shared `Layout` and are rendered once for the whole app — a page never builds its own. No fixed-width bordered `div` acting as a sidebar, no page-level app bar, no second brand; a routed page renders through `<Page>` and nothing above it.

- **A design mock showing a left nav column means the app's existing sidebar** — reproduce it by editing the nav items, not by drawing a sidebar inside the page. Build only the mock's content region.
- **List-on-the-left / detail-on-the-right inside one page** (master/detail) is `<Main>` + the aside via `useAsideContent(selected ? <Panel … /> : null)`, or a two-column `Grid`/`Flex` of `Card`s in the content area — never a hand-rolled sidebar and never a copy of the framework `Sidebar`.
- Custom chrome only when the user asks for it in words.

### `const s` styling

All Tailwind class strings live in a `const s` object at the top of the file (never inline in feature/layout JSX), grouped by UI region with nested objects mirroring the DOM.

```ts
const s = {
  root: 'flex flex-col gap-5 h-full',
  stat: {
    card: 'bg-surface border border-border rounded-lg px-5 py-4',
    change: (positive: boolean) => cn('text-xs font-medium mb-0.5', positive ? 'text-success' : 'text-destructive'),
  },
}
```

- Short static strings (`cn('shrink-0', className)`) and `_internal/ui` primitives can stay inline.
- Predictable variants go **inside** `s` (`s.stat.change(positive)`) — never `cn(s.key, extra)` at the call site.
- Never create a separate `.css` or `styles.ts` file.
- Variant maps (status colors): typed `Record<Union, string>` in `constants.ts` using `-subtle` token families; fixed domain palettes use the topic primitives in `_internal/styles/primitives.css` (RFC 0010 §4.1) — never ad-hoc inline colors.

## File uploads

Browser uploads to the File service (RFC 0073) go through **`uploadFile` from
`@internal/lib`** — never hand-rolled `fetch`/XHR upload code. Pass it the app api calls
that wrap the api plugin's `createUpload`/`completeUpload`, plus `onProgress` for the
progress UI; it PUTs the blob directly to storage (presigned URL), retries once on network
failure, and finalizes. Give it `maxSizeMb`/`allowedContentTypes` mirroring the server
config so users get instant feedback; the server still enforces both.

## Error handling

See [RFC 0072](../docs/rfc/0072-frontend-error-handling.md) for the full design. In short — every
api failure is normalized once, at the client choke point (`src/app/http.ts`), into `ApiError`
(`@internal/lib/api-error`): a guaranteed human-readable `.message` plus a `kind` —
`'environmental'` (network/502-504 — handled by the app-shell `<ConnectivityGate>`, no page wiring
needed), `'page'` (404/403/other 4xx or a 500 on a GET), or `'call'` (4xx/500 on a mutation, 401). Pages and
stores never need to special-case the three raw shapes (`TypeError`, parsed JSON body, string)
the generated client can produce — `ApiError.toString()` is always readable.

- **Store convention:** `error: string | null`, set from `errorMessage(err, fallback)` /
  `apiError.message` — never raw `String(err)`. `ApiError extends Error`, so even a stray
  `String(err)` is readable now, but new code should still read `.message` explicitly.
- **Page-scoped failures** (failed initial load, 404/403): pass `error`/`onRetry` to `<Page>` —
  `<Page title="..." error={error} onRetry={init}>`. This renders the shared `ErrorState`
  primitive centered in the content area **instead of** children; don't hand-roll error ternaries.
  Only pass `error` for the true initial-load case — a later action/mutation failure on an
  already-loaded page is call-scoped and stays as an inline banner/toast, not a full replace.
- **Never render a raw `error` object** in JSX (`{error}` where `error` isn't already a string) —
  route it through `ApiError.message` / `errorMessage()` first.
- Environmental failures (api unreachable, 502/503/504) and render crashes are handled for you — no per-page
  wiring — by `<ConnectivityGate>` and `<RouteErrorBoundary>`, both mounted once in the shared
  `_internal/components/layout/Layout.tsx`.

## Adding a new feature

1. Create `src/features/<name>/` — minimum `pages/<Name>/<Name>.tsx`, `types.ts`, `index.ts`; add `store.ts`, `lib/`, `i18n/`, `constants.ts`, `components/` as required.
2. Export pages and public types/stores from `index.ts`.
3. Add a route in `core/App.tsx` (import from the barrel only).
4. Add a nav item to `NAV_ITEMS` in `src/components/layout/Sidebar.tsx`.
5. Register the i18n namespace in `core/i18n.ts` if it has translations.
6. Feature types stay in the feature's `types.ts` — never `src/types/`.
