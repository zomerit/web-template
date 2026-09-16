# Web conventions (shared / boilerplate)

> Normative rules. RFC numbers in parentheses (`0016`–`0022`, …) name the design record behind a rule.

## Stack

- **React 19** + **TypeScript** + **Vite 8**, **React Router v7**
- **Tailwind CSS v4** via `@tailwindcss/vite` — no `tailwind.config.js`; configured in CSS only
- **Radix UI** primitives for all interactive/accessible components; `clsx` + `tailwind-merge` via shared `cn`
- **React Compiler** — never use `useMemo`, `useCallback`, or `React.memo`; memoization is automatic

## File structure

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

**Naming:** folders kebab-case; files exporting a React component/context PascalCase matching the export (`Dashboard.tsx`); everything else kebab-case (`use-theme.ts`). **Never `index.tsx`** — import named files directly.

**Aliases:** `@/` → `src/`, `@internal/` → `src/_internal/`. Always use aliases across folders; never `@/_internal/`, never deep relative paths (`../../..`).

**Splitting:** start as one file; split into a kebab-case folder named after the component when it has multiple distinct UI regions _or_ sub-components needing independent props/state — not line count alone. Main export keeps its file (`database-panel/DatabasePanel.tsx`), sub-components sit beside it as private files; promote one to `features/X/components/` or (cross-feature) `components/` only when reused. **Review trigger:** any React file over **250 lines** with a separable sub-section must be split. Pages split the same way, into siblings in `pages/<page-name>/` (`Experts.tsx` + `ExpertCard.tsx`) — never a nested `components/`; moved siblings import `../../lib` / `../../store` / `../../types`, and each other as `./Sibling`.

## `_internal` — the ui-kit layer

- **Consume, don't edit** — import from `@internal/ui`, `@internal/lib`, etc. Override at project level: CSS after the `_internal` block in `src/styles/index.css`; components by shadowing/wrapping in `src/components/`.
- **Never fork an `_internal` hook** — shadowing is for visual components only, not stateful layout hooks (`useLayout`, `useAsideContent`, `useSidebarContent`, …); a copy fights the original over shared layout state. Drive the aside **only** via `useAsideContent(content, onClose?)` from `@internal/components`: pass `selected ? <Panel … /> : null` (open exactly while content is non-null), and `onClose` to clear the caller's selection. If a primitive lacks a capability, flag the gap instead of forking.
- New primitives go in `_internal` only if every fork needs them; otherwise `src/features/<name>/` or `src/components/`.

### Compose from ui-kit primitives — don't hand-roll

Build pages/panels from `@internal/ui` primitives, mirroring a sibling feature's page. A raw `<table>`/`<input>`/`<select>`, ad-hoc flex/grid `div`s, or `text-[15px]`/`text-zinc-500` where a primitive exists is a defect. `Grid`/`Flex`/`Box`/`Section`/`Card` own **all** layout, spacing, and structure; `const s` Tailwind is the last resort for visual details no primitive covers (one-off color, `truncate`, hover transition). A page whose `const s` is full of `flex`/`grid`/`gap`/`px`/`py` is not finished — get this right on the **first** pass.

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

**One header per page — the page never builds a second one.** Every routed page renders through the shared `<Page>` from `@internal/components/layout`, and the `PageHeader` that `<Page>` renders is that page's **only** header. Title, breadcrumbs, and page-level actions are `<Page>` **props**, never JSX in the page body:

```tsx
<Page
  title={t('tasks.title')}
  breadcrumbs={BREADCRUMBS}
  actions={[
    { name: 'new', label: 'New task', icon: Add, placement: 'primary', handler: openCreate },
    { name: 'refresh', icon: Refresh, tooltip: 'Refresh', handler: init },
  ]}
>
  {/* content only — no repeated title, no toolbar row */}
</Page>
```

**The defect to avoid** (the most common one): a second header hand-rolled at the top of the content — a `<Flex justify="between">` holding a `<Heading>` and some buttons, a `<Card>` acting as a toolbar, or the page title repeated above the table. It duplicates the title, drifts out of alignment with every other page, and strands the actions outside the responsive rules `PageHeader` owns (compact bottom bar, `⋯` overflow). Delete it and move the pieces into `title` / `breadcrumbs` / `actions`.

- **Page-level actions** — create, import, refresh, export, settings, delete — go in `actions`, ordered by `placement` (`'primary'` | `'secondary'` | `'overflow'`), not by where you put the button.
- Something the header can't express as a button still goes **through** `actions` as a custom node: `{ name: 'filters', custom: <FilterBar /> }`.
- **Not a second header:** controls scoped to a section rather than the page — a table's own search/filter row, bulk actions on selected rows, a panel's toolbar in the `Aside`. They belong to the thing they act on.
- A `<Heading>` **inside** the content (naming a card group or a section) is fine — it names a region, not the page.
- **Full-bleed tool surfaces** — a chat canvas, an embedded preview, a code editor — may own their chrome entirely and render no `<Page>`, when the page _is_ the tool and a title bar above it would be a second header rather than the first. That is a deliberate, per-page exception, not a fallback: prefer `<Page flush fill>` and reach for it only when the surface's own chrome is the design.
- Pages rendered **outside** the app shell (a pre-auth landing page, an onboarding wizard shown instead of the `Layout`) are not in the Main area and this rule doesn't reach them.
- Use `PageHeader` / `Main` directly only inside layout primitives or when implementing `<Page>`. Never nest a `<Main>` inside `<Page>` — `<Page>` already renders one, and a second gives you nested scroll areas, doubled padding, and two `<main>` landmarks.

**Refactor trigger:** when you touch a page that hand-rolls any of the below, replace it with the primitive.

- **Data:** `DataTable` full grid — sort/filter/paginate/columns/selection (0015) · `Table` plain styled table (0022)
- **Inputs:** `Select` any dropdown, single- or multi-select (0016) · `InputText` text field, search box, filter (0018) · `InputNumber` range/step/int/float (0019) · `InputDate` / `DatePicker` (0017)
- **Layout & type:** `Box` / `Flex` / `Grid` / `Section` / `Container` — every stack, row, card grid, gap (0020) · `Text` / `Heading` for any text (0021)
- **Display:** `Badge` / `Card` / `Inset` / `Progress` / `Spinner` / `Skeleton` (0022) · `RadioGroup` / `CheckboxGroup` / `SegmentedControl` for grouped controls (0022)
- **Objects & modals:** `Form` (schema-driven, `Field<T>[]`) to edit an object, `ObjectViewer` (same schema) to display one (0023) · `Dialog` / `AlertDialog` for modals and destructive confirms (0008)
- **Messages:** `NotificationBar` · `Callout` · toast — see [Messages](#messages--pick-by-where-it-sits)

These share a `size` / `radius` / `clearable` / tint prop vocabulary (0016–0022); layout (0020) and typography (0021/0031) primitives are closed-enum (`gap="4"`, `role="body"`) — prefer them over `const s`. `Text`/`Heading` take no `size`; pick visual style via semantic `role` (`display` | `title` | `heading` | `subheading` | `body` | `label` | `caption` | `footnote`).

### Messages — pick by where it sits

| Use                   | Where                                                               | For                                                                                                     |
| --------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **`NotificationBar`** | **first** in a page, panel, dialog or form                          | what concerns the whole surface: a failed load or submit, a read-only/gated state, a change in progress |
| **`Callout`**         | **inline**, right beside the field, row, step or button it is about | a note or failure about that one thing                                                                  |
| **toast**             | floating                                                            | news that comes and goes on its own                                                                     |

- `NotificationBar` — `type` `info` | `success` | `warning` | `error` (fixed bold glyph; `error`/`warning` are `role="alert"`), optional `title` and `actions`, the message as children. It is a solid `notice-*` fill, the loudest thing on screen — so **one** per surface; don't use it for routine hints. Buttons in `actions` take the bar's ink automatically — pass plain `variant="outline"`/`"ghost"`, never a color.
- `Callout` — soft tint, `Callout.Root color` + `Callout.Text`. Never a substitute for the bar at the top of a surface.
- A page's **initial** load failure is neither — it is `<Page error>` (see [Error handling](#error-handling)).
- Never hand-roll one: a tinted/bordered `div`, or a red `Text` holding a message (`className="text-destructive"`), is always one of the three above.

### Icons

Render via `<Icon icon={Storage} size="sm" />` from `@internal/ui` with an icon constant — never render an icon as JSX directly (`<Storage size={15} />` ❌).

- **Import all icons from `@/icons`** (`src/icons.ts` — Material Symbols rounded, inlined, tree-shakeable). Weight is W400; append `W100`…`W700` to the name for another (`WarningW700`). Never import from `@internal/ui/icons` in feature code.
- **Adding an icon:** import it from `@/icons`, then run `npm run icons:generate` (from the web app's folder). Never hand-edit the registries, never hand-write an SVG `path` — a wrong path still typechecks and renders, just as the wrong glyph. The name must exist in Material Symbols (rounded), else the generator fails and names the offender. A `PostToolUse` hook (`.claude/hooks/icons.sh`) re-runs it after any edit touching the registries or an icon import.
- `size`: `'xs'` (12) | `'sm'` (16) | `'md'` (20, default) | `'lg'` (24) | `'xl'` (32), or raw px.
- Interactive icons: wrap in a `<button>`, no `onClick` on the icon.

### Dark mode

Class-based (`@custom-variant dark` in `src/styles/index.css`); `ThemeContext` toggles `dark` on `<html>`, persists to `localStorage`, defaults from `prefers-color-scheme`.

**Style with semantic tokens, not raw palette + `dark:` pairs** — tokens flip per mode automatically. Raw palette is the exception for genuinely one-off non-themed colors, and must still carry the `dark:` variant.

- **Surfaces:** `bg-surface` / `bg-surface-sunken` / `bg-muted` — not `bg-white dark:bg-zinc-900`, `bg-zinc-100 dark:bg-zinc-800`
- **Ink:** `text-foreground` / `text-muted-foreground` / `text-subtle-foreground` — not `text-zinc-900 dark:text-zinc-50`, `text-zinc-500`, `text-zinc-400`
- **Lines & accents:** `border-border` · `bg-primary text-primary-foreground` (not `bg-blue-500 text-white`) · `text-success` / `text-destructive` (not `text-emerald-500` / `text-red-500`)

**Every action color is a _pair_: `X` is the fill, `X-foreground` is the ink that sits on that fill.** Pick by what's behind the text, not by the mood you want: `text-destructive-foreground` (white) on a filled `bg-destructive`; `text-destructive` — the fill used as ink — on a neutral surface (`bg-surface`, `bg-muted`, transparent); `text-destructive-subtle-foreground` on a tinted `bg-destructive-subtle`. Same for `primary` / `success` / `warning`. `text-destructive` on `bg-destructive` is red-on-red in **both** modes.

### Theming — override tokens at project level

Token **values** live in `src/_internal/styles/themes/light.css` / `dark.css`. Read them for token names and groups, **never edit them to retheme** — a retheme is always a project-level override appended to `src/styles/index.css` below the `project overrides` line (same selector, same specificity, later in the cascade, so it wins). Primary/ring follow the **brand ramp**: recolor the accent by redefining `--color-brand-50…950` in `@theme`, not by repointing `--color-primary-*`.

```css
/* project overrides */
:root {
  --color-surface-sunken: var(--color-neutral-50);
}
.dark {
  --color-surface-sunken: var(--color-neutral-950);
}
@theme {
  --color-brand-600: var(--color-orange-600); /* …and the rest of the 50…950 stops */
}
```

Token **names** never change — only values. A new name must be registered in the framework's `tokens.css`, so reuse an existing token instead.

### `type` vs `interface`

`type` for all feature code. `interface` reserved for `_internal` (props `extends ComponentPropsWithoutRef<...>`) — so `interface` signals a primitive wrapper.

## Features

A **feature** is a vertical slice: a folder (`src/features/<name>/`) and a URL segment (`/<name>`, `/api/<name>`) owning its pages, i18n, Zustand state, lib, and types.

**When to introduce one — two or more true → feature**; only one → inside an existing feature or `src/components/`: distinct backend entity with CRUD (`/api/<name>`); a top-level nav item; its own pages (list / detail / create-edit); its own i18n namespace; its own Zustand store; a non-technical user would name it as a thing the product "has".

**Rule of thumb:** "this **is** a Foo" (noun) → feature; "this **adjusts** / is used **by** Foo" → existing feature or shared code (date-range picker → `components/`; dark-mode toggle → `core/`).

### Feature anatomy

```
features/invoices/
  pages/
    invoices/Invoices.tsx              ← list page (folder kebab, file PascalCase)
    invoice-detail/InvoiceDetail.tsx   ← detail/edit page
  components/        ← used only inside this feature
  lib/               ← one function per kebab-case file + index.ts barrel
  i18n/              ← en.json, fa.json
  store.ts, types.ts, constants.ts   ← Zustand store(s); types; STATUS_STYLES, BREADCRUMBS, defaults
  index.ts           ← public API barrel
```

Pages always live at `pages/<page-name>/<PageName>.tsx`, never directly under `pages/`; import lib helpers from `./lib`, never individual files (no flat `actions.ts`). Add folders by need, not ceremony — no empty placeholders.

### Every route has its own page folder, named after its path

Every `<Route>` that renders a page (anything except a `<Navigate>` redirect) renders `features/<feature>/pages/<page-name>/<PageName>.tsx`. The `<page-name>` is the page's **own path segment**. It is not the feature's name, and it is not the page's title. Inner routes follow the same rule. A page that hosts its own `<Routes>` (a workspace shell with a tree of inner pages) gives each inner page a folder under `pages/`, whether that page belongs to the shell's feature or to another one.

| Route                               | Page                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `/invoices`                         | `invoices/pages/invoices/Invoices.tsx`                                                                                         |
| `/workspace/history` (inner route)  | `workspace/pages/history/History.tsx`, a folder beside the shell's own `workspace/Workspace.tsx`                               |
| `/workspace/invoices` (inner route) | `invoices/pages/invoices/Invoices.tsx`. The shell imports it from the `invoices` barrel                                        |
| `/requests`, rendered by `support`  | `support/pages/requests/Requests.tsx`. The feature folder may differ from the path, but the page folder may not                |
| `/invoices/:id`                     | `invoices/pages/invoice-detail/InvoiceDetail.tsx`. A `:param` segment makes the page the entity's detail page                  |
| `/invoices/new`                     | `invoices/pages/new-invoice/NewInvoice.tsx`. If one page both creates and edits, it serves `new` and `:id` as `invoice-detail` |
| `/stores/:storeId/settings/theme`   | `stores/pages/store-theme/StoreTheme.tsx`. Under an entity scope, prefix the entity and drop grouping segments                 |

- **Name the component after its folder.** `invoices/Invoices.tsx` exports `function Invoices()`. The barrel, or the feature's own router, aliases it as `InvoicesPage`. The file never adds a `Page`, `SubPage`, `Screen` or `View` suffix.
- **Give each page one path.** If the same page needs a second URL (an alias, or an old path kept so saved links still work), make that URL a `<Navigate … replace />` to the main path. Don't add a second `<Route>` that renders the page.
- **Rename the folder with the route.** When a route's path changes, rename its page folder and export in the same change, and keep the old path as a redirect.
- **Delete or route orphan page folders.** A `pages/<name>/` that no route renders is dead code. A page the app renders in place of the shell (a landing page, an onboarding gate) is not an orphan: its folder is named after the page, because it has no path. A part of another page (an aside, a tab, a wizard step) is a sibling file of that page, not a page. View state that never reaches the URL, such as the selected table, gets no page folder.

`src/app/page-folders.test.ts` enforces this section. It reads every `<Route>` and follows each one through the barrels to its page folder. Pages that render in place of the shell go in its `SHELL_PAGES` list.

### The barrel (`index.ts`) is the public API

The only entry point other features and `core/` may import from; anything not re-exported is private. Never reach into internals (`@/features/invoices/store` ❌) — to share across features, promote to `src/components/`, `src/types/`, or `_internal/`.

```ts
export { Invoices as InvoicesPage } from './pages/invoices/Invoices'
export { useInvoicesStore } from './store'
export type { Invoice, InvoiceStatus } from './types'
```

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
      if (err) return set({ error: errorMessage(err, 'Failed to load invoices') })
      set({ invoices: data ?? [] })
    } catch (e) {
      set({ error: errorMessage(e, 'Failed to load invoices') })
    } finally {
      set({ loading: false })
    }
  },
}))
```

- **Consume with a selector:** `useInvoiceStore((s) => s.invoices)`. Outside React: `useInvoiceStore.getState()`.
- State + actions together in `store.ts`. `lib/` must not import the store — the store calls `lib/`. Derived values go in selectors or `lib/`, not extra state fields.

## Layout & styling

**Shared layout components** in `components/layout/`: `Layout.tsx` (Sidebar + AppBar + content), `Sidebar.tsx`, `AppBar.tsx`, `Brand.tsx`, `PageHeader.tsx`, `Main.tsx`, `Aside.tsx`. **Page pattern:** root `flex flex-col gap-5 h-full` → `PageHeader` (title, breadcrumbs) → body `flex gap-5 flex-1 min-h-0` containing `<Main>` and optional `<Aside>`. Feature pages don't assemble this themselves — `<Page>` is that pattern, and its `PageHeader` is the page's only header (see [Compose from ui-kit primitives](#compose-from-ui-kit-primitives--dont-hand-roll)).

**Padding is on by default** on `Main`, `Sidebar`, `Aside`, `Page` — don't add `padded` or inline `px-*`. Pass **`flush`** only for edge-to-edge content (chat, canvas); `Aside`'s equivalent is `setAsideFlush(true)`; `Main`'s `fill` bypasses the scroll area for panels managing their own layout.

**Sidebar:** `bg-surface-sunken`, `border-r border-border` in light (borderless dark); collapses to icon-only (`w-14`) with `Tooltip` labels; active nav item `bg-primary text-primary-foreground` via `NavLink` `isActive`.

**NavPanel** (`navMode="sidebar"`): the collapse toggle sits in the brand row, and collapsing hides
`brandSlot` and `navBottomSlot` and reduces every remaining row to a centred icon with a `Tooltip`
label. The panel's foot is app-owned — `navBottomSlot` for custom items, `userSlot` for the account
and notifications — so those rows take their geometry from **`navPanelItemClass({ collapsed })`**
(`@internal/components/layout`) and read `collapsed` from `useLayout().isNavPanelCollapsed`. Never
re-type the row classes: a hand-copied nav row keeps its labelled width when the panel collapses.

**Compact nav drawer closes itself** — on any route change, and when the user picks an item in the `<Sidebar>` body (a link, button, or `role="button"`/`option`/`treeitem` row). Inputs, menu triggers (`aria-haspopup`), expanders (`aria-expanded`) and controls that `stopPropagation` keep it open. Don't close it from page code; mark a region `data-drawer-keep-open` only when picking there should leave the list visible.

**App chrome is not page content.** The nav sidebar, app bar, brand, and user menu belong to the shared `Layout`, rendered once for the whole app — a page never builds its own. No fixed-width bordered `div` acting as a sidebar, no page-level app bar, no second brand.

- **A design mock showing a left nav column means the app's existing sidebar** — edit the nav items; build only the mock's content region.
- **List-on-the-left / detail-on-the-right inside one page** (master/detail) is `<Main>` + the aside via `useAsideContent(selected ? <Panel … /> : null)`, or a two-column `Grid`/`Flex` of `Card`s in the content area — never a hand-rolled or copied `Sidebar`.
- Custom chrome only when the user asks for it in words.

### Naming layout regions

Every region of the app shell has **one name**, used identically by the agent, by users describing
a change ("put the form in the **Aside**"), and by the DOM. Keep these names; users learn them
from the product's help and use them verbatim.

```
┌─ Layout ────────────────────────────────────────────────────────────┐
│ HeaderBar          app-wide bar, optional · HeaderNav sits inside   │
├──────────┬──────────────┬───────────────────────────────┬───────────┤
│          │              │ ┌─ Page ────────────────────┐ │           │
│ NavRibbon│  NavSidebar  │ │ PageHeader                │ │   Aside   │
│    or    │  (contextual │ │  title-row · breadcrumbs  │ │  (detail  │
│ NavPanel │   section —  │ │  actions                  │ │   panel,  │
│          │   the tree,  │ ├─ Main ────────────────────┤ │  pinnable)│
│ (primary │   the list)  │ │                           │ │           │
│   nav)   │              │ │      page content         │ │           │
│          │  Sidebar     │ │                           │ │           │
│          │  fills it    │ └───────────────────────────┘ │           │
└──────────┴──────────────┴───────────────────────────────┴───────────┘
   at compact width: NavRibbon → bottom bar · NavSidebar → NavDrawer · Aside → bottom sheet
```

`navMode` picks **one** of the two nav shapes, and they are not interchangeable in what else
they allow: `NavPanel` (`navMode="sidebar"`) _replaces_ the contextual `NavSidebar` rather than
sitting beside it — `Layout` gates both Sidebar placements on `!isNavPanel`, so a page's
`<Sidebar>` renders nothing in that mode.

**Tag every chrome component so the DOM reads like that diagram:**

- **`data-component="<ComponentName>"`** on the root element — PascalCase, matching the export.
- **`data-part="<kebab-region>"`** on meaningful wrappers inside it, mirroring the `const s` keys
  (`s.body` → `data-part="body"`). Only unique within the parent, so selectors scope:
  `[data-component="Layout"] [data-part="content"]`.
- Keep both in production builds — they are what makes a bug report from a live session readable.
- A component that renders two presentations (`NavRibbon`'s rail + bottom bar, `Aside`'s panel +
  sheet) tags **both** with the same `data-component` and different `data-part`.
- A ui-kit primitive standing in as a region root must forward the tags (see `ScrollArea`) —
  passing `data-part` to a component that doesn't spread props silently drops it.

**These are for debugging and for naming things in conversation — not test selectors.** e2e picks
elements by role and accessible name (`getByRole('complementary', { name: 'Detail panel' })`), which
verifies the a11y tree as a side effect; a `data-testid` would let a broken tree pass. So **give
every landmark an `aria-label`** when more than one of its role can be on screen at once — the two
`<nav>`s of `NavRibbon` are `"Primary"` / `"Primary (compact)"`, `NavSidebar`'s is `"Section"`.
Reach for `data-testid` only for a node with no accessible identity at all (a resize handle, a canvas).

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
- A `className` on a primitive **tweaks** it — `<Button className="w-full">` keeps its variant and size. But `cn` is tailwind-merge: a class in a group the primitive already sets (text color, background, padding, radius) **silently replaces** it, with no type or lint error. So never pass a color class to a primitive that already colors itself — `<Button variant="destructive" className="text-destructive">` (same for `AlertDialogAction`) throws away the white ink and renders red-on-red. Retint by prop or token override, not by `className`.
- To render a button with no kit styling at all (icon-only affordances, drag handles, card-shaped options), say so: `<Button unstyled className={s.dragHandle}>`.
- Predictable variants go **inside** `s` (`s.stat.change(positive)`) — never `cn(s.key, extra)` at the call site.
- Never create a separate `.css` or `styles.ts` file.
- Variant maps (status colors): typed `Record<Union, string>` in `constants.ts` using `-subtle` token families; fixed domain palettes use the topic primitives in `_internal/styles/primitives.css` (RFC 0010 §4.1) — never ad-hoc inline colors.

## Authentication

**Sign-in is already provided.** `src/app/app-init.ts` redirects to the OIDC authorize URL, `login-callback` exchanges the `sid` for a session token, and the api's `_internal/features/auth` validates it on every request. A request to "add login" / "implement authentication" is **never** a new login page, a `users`/password table, or a second token scheme. Build on what exists: which routes need a session, what happens after first sign-in, the app-local `users` row keyed off the session.

**On the Build Server the preview never shows the sign-in screen, and that is by design.** The sandbox sets `VITE_DEV_BYPASS_AUTH=true` with `VITE_DEV_EMAIL` set to the owning user's email. `appInit` then calls `POST /api/auth/test` (served only when the api runs with `NODE_ENV=dev`) and stores the token it gets back. The sandbox api has no OIDC config, so the real redirect cannot work there.

- **Never** set `VITE_DEV_BYPASS_AUTH=false` or remove the bypass to "fix" or "test" login. The preview stops booting.
- When the user asks how login works, or why they are already signed in, say so plainly. The preview signs them in as themselves. The real sign-in screen, sign-out, and signing back in first run on the Rehearsal Server, so test that journey there (the help page "The servers" explains this for users).
- The session's `roles` is `[]` in every environment today, including real sign-in. An `x-roles` gate is unreachable for everyone, so don't add one without flagging that gap to the user.

## File uploads

Browser uploads to the File service (RFC 0073) go through **`uploadFile` from `@internal/lib`** — never hand-rolled `fetch`/XHR. Pass it the app api calls wrapping the plugin's `createUpload`/`completeUpload`, plus `onProgress`; it PUTs the blob straight to storage (presigned URL), retries once on network failure, and finalizes. Give it `maxSizeMb`/`allowedContentTypes` mirroring the server config for instant feedback; the server still enforces both.

**In a rich text field, uploads are opt-in.** `RichTextEditor` (and the app's `RichTextField` wrapper) takes `uploads` — `['image']`, `['file']`, or both — and offers **nothing** by default, even with the upload port wired: no slash item, no file picker, no paste/drop handling. Add a kind only where the requirement actually asks the field to take a picture or an attachment; a description or a notes field is a plain rich text field. There is deliberately no "image by URL" item — a publicly reachable image URL is the rare case, and it stores an off-site reference the product does not own.

## Error handling

Every api failure is normalized once (RFC 0072), at the client choke point (`src/app/http.ts`), into `ApiError` (`@internal/lib/api-error`): a guaranteed human-readable `.message` plus a `kind` — `'environmental'` (network/502-504), `'page'` (404/403/other 4xx, or a 500 on a GET), or `'call'` (4xx/500 on a mutation, 401). Pages and stores never special-case the raw shapes (`TypeError`, parsed JSON body, string) the generated client can produce.

- **Store convention:** `error: string | null`, set from `errorMessage(err, fallback)` / `apiError.message` — never raw `String(err)`.
- **Page-scoped failures** (failed initial load, 404/403): `<Page title="..." error={error} onRetry={init}>` renders the shared `ErrorState` **instead of** children — don't hand-roll error ternaries. Initial load only; a later failure on a loaded page is call-scoped — a `NotificationBar` or `Callout`, by where it sits (see [Messages](#messages--pick-by-where-it-sits)).
- **Never render a raw `error` object** in JSX — route it through `ApiError.message` / `errorMessage()` first.
- Environmental failures (api unreachable, 502/503/504) and render crashes need no per-page wiring: `<ConnectivityGate>` and `<RouteErrorBoundary>` are mounted once in `_internal/components/layout/Layout.tsx`.

## Adding a new feature

1. Create `src/features/<name>/` — minimum `pages/<Name>/<Name>.tsx`, `types.ts`, `index.ts`; add `store.ts`, `lib/`, `i18n/`, `constants.ts`, `components/` as required. Feature types stay here — never `src/types/`.
2. Export pages and public types/stores from `index.ts`.
3. Route in `core/App.tsx` (barrel imports only), nav item in `NAV_ITEMS` (`src/components/layout/Sidebar.tsx`), i18n namespace in `core/i18n.ts` if it has translations.
