# Web conventions (shared / boilerplate)

> Normative rules. RFC numbers in parentheses (`0016`–`0022`, …) name the design record behind a rule.

## Stack

- **React 19** + **TypeScript** + **Vite 8**, **React Router v7**
- **Tailwind CSS v4** via `@tailwindcss/vite` — configured in CSS only, no `tailwind.config.js`
- **Radix UI** primitives for all interactive/accessible components; `clsx` + `tailwind-merge` via shared `cn`
- **React Compiler** — never `useMemo`, `useCallback` or `React.memo`; memoization is automatic

## File structure

```
src/
  _internal/   ← ui-kit layer (framework-owned — consume, don't edit): components/, lib/, styles/
  app/         ← app wiring you DO edit: App.tsx (routes), nav-items.ts, i18n.ts, app-init.ts
  features/    ← one folder per feature domain
  components/  ← shared UI (no feature dependency), incl. layout/Layout.tsx
  styles/      ← project entry; imports _internal then overrides
  types/       ← shared TS interfaces
  contexts/    ← shared React contexts
  icons.ts     ← the app's icon set (see Icons)
  main.tsx
```

**Naming:** folders kebab-case; files exporting a React component/context PascalCase matching the export (`Dashboard.tsx`); everything else kebab-case (`use-theme.ts`). **Never `index.tsx`** — import named files directly.

**Aliases:** `@/` → `src/`, `@internal/` → `src/_internal/`. Always alias across folders; never `@/_internal/`, never deep relative paths (`../../..`).

**Splitting:** start as one file; split into a kebab-case folder named after the component when it has multiple distinct UI regions _or_ sub-components needing their own props/state — not for line count alone. The main export keeps its file (`database-panel/DatabasePanel.tsx`) with private sub-components beside it; promote one to `features/X/components/` or (cross-feature) `components/` only when reused. **Review trigger:** a React file over **250 lines** with a separable sub-section must be split. Pages split the same way, into siblings in `pages/<page-name>/` (`Experts.tsx` + `ExpertCard.tsx`) — never a nested `components/`; siblings import `../../lib` / `../../store` / `../../types`, and each other as `./Sibling`.

## `_internal` — the ui-kit layer

- **Consume, don't edit** — import from `@internal/ui`, `@internal/lib`, etc. Override at project level: CSS after the `_internal` block in `src/styles/index.css`; components by shadowing/wrapping in `src/components/`.
- **Never fork an `_internal` hook** — shadow visual components only, never stateful layout hooks (`useLayout`, `useAsideContent`, `useSidebarContent`, …); a copy fights the original over shared layout state. Drive the aside **only** via `useAsideContent(content, onClose?)` from `@internal/components`: pass `selected ? <Panel … /> : null` (open exactly while non-null) and `onClose` to clear the selection. If a primitive lacks a capability, flag the gap instead of forking.
- New primitives go in `_internal` only if every fork needs them; otherwise `src/features/<name>/` or `src/components/`.

### Compose from ui-kit primitives — don't hand-roll

Build pages and panels from `@internal/ui` primitives, mirroring a sibling feature's page. A raw `<table>`/`<input>`/`<select>`, an absolutely-positioned `div` of `<button>`s as a menu, ad-hoc flex/grid `div`s, or `text-[15px]`/`text-zinc-500` where a primitive exists is a defect. `Grid`/`Flex`/`Box`/`Section`/`Card` own **all** layout, spacing and structure; `const s` Tailwind is the last resort for visual details no primitive covers (a one-off color, `truncate`, a hover transition). A page whose `const s` is full of `flex`/`grid`/`gap`/`px`/`py` is not finished.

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

**One header per page.** Every routed page renders through `<Page>` from `@internal/components/layout`, and the `PageHeader` it renders is the page's **only** header. Title, breadcrumbs and page-level actions are `<Page>` **props**, never JSX in the page body:

```tsx
<Page
  title={t('tasks.title')}
  breadcrumbs={BREADCRUMBS}
  actions={[
    {
      name: 'new',
      label: 'New task',
      icon: Add,
      placement: 'primary',
      handler: openCreate,
    },
    { name: 'refresh', icon: Refresh, tooltip: 'Refresh', handler: init },
  ]}
>
  {/* content only — no repeated title, no toolbar row */}
</Page>
```

**The most common defect:** a second header hand-rolled at the top of the content — a `<Flex justify="between">` holding a `<Heading>` and buttons, a `<Card>` acting as a toolbar, or the title repeated above the table. It duplicates the title, drifts out of alignment, and strands the actions outside `PageHeader`'s responsive rules (compact bottom bar, `⋯` overflow). Delete it; move the pieces into `title` / `breadcrumbs` / `actions`.

- **Page-level actions** (create, import, refresh, export, settings, delete) go in `actions`, ordered by `placement` (`'primary'` | `'secondary'` | `'overflow'`), not by where you put the button. What the header can't express as a button still goes **through** `actions` as a custom node: `{ name: 'filters', custom: <FilterBar /> }`.
- **`placement` says where, `modifiers` says how it looks** — and `placement` is the _only_ way to move an action. `PageHeader`, `SidebarHeader` and the `Aside` header (`setAsideActions`) are one shared header row — same height, button size and `⋯` — and read it identically, so the same action object behaves the same in all three. `modifiers` carries look alone: `'danger'` (destructive tint), `'circle'` (a neutral filled disc), **`'accent'`** (a filled disc in the theme colour — the one action a surface exists to invite, e.g. a round green **+** in a sidebar header), `'desktop-only'`, and `PageHeader`'s `'title-adjacent'` / `'adjacent-prev'` / `'inline'` (a primary action's phone bottom-bar button sized to its label, at the right, instead of filling the bar). An action's shape and size are the kit's job: never hand-roll `<button className="w-14 h-14 rounded-full bg-primary …">` next to a header.

```tsx
<Sidebar
  title="Topics"
  actions={[
    { name: 'add', label: 'Add topic', icon: Add, modifiers: ['accent'], handler: openCreate },
    { name: 'sort', label: 'Sort', icon: Sort, placement: 'overflow', handler: openSort },
  ]}
>
```

- **Not a second header:** controls scoped to a section (a table's own search/filter row, bulk actions on selected rows, a panel's toolbar in the `Aside`), or a `<Heading>` inside the content naming a card group or section.
- **Full-bleed tool surfaces** (chat canvas, embedded preview, code editor) may own their chrome and render no `<Page>` when the page _is_ the tool — a deliberate per-page exception, not a fallback; prefer `<Page flush fill>`. Pages rendered **outside** the app shell (pre-auth landing, an onboarding wizard shown instead of the `Layout`) are outside this rule.
- Use `PageHeader` / `Main` directly only inside layout primitives or when implementing `<Page>`. Never nest `<Main>` inside `<Page>` (nested scroll areas, doubled padding, two `<main>` landmarks).

**Refactor trigger:** when you touch a page that hand-rolls any of these, replace it with the primitive.

- **Data:** `DataTable` full grid — sort/filter/paginate/columns/selection (0015) · `Table` plain styled table (0022) · `Tree` any hierarchy (files, a schema, nested categories) — controlled, keyboard-navigable, grows into a phone list below `md`
- **Charts:** `LineChart` / `AreaChart` / `BarChart` (`stacked`) / `DonutChart` / `Sparkline` — fed plain rows and up to six `series`; colour follows series order (never pick colours), and each ships a legend, a tooltip and a **Show as table** view. Never hand-draw an SVG chart or add a chart library
- **Boards:** `Board` — columns of cards moved by drag, keyboard or (on a phone) a **Move to…** menu; `onMove({ itemId, toColumn, toIndex })` tells you what moved, your store persists it. Never hand-roll drag-and-drop
- **Calendars:** `Calendar` — month / week / day / agenda in an explicit `timeZone` (the business's), DST-safe; `onEventChange` gets drags, resizes and Alt + arrow moves snapped to 15 minutes; below `md` it is the agenda. Zoned-date arithmetic is `zonedToInstant` / `zonedParts` / `addDays` from `@internal/lib` — never `Date` setters for another zone
- **Inputs:** `Select` any dropdown, single or multi (0016) · `InputText` text field, search box, filter (0018) · `InputNumber` range/step/int/float (0019) · `InputDate` / `DatePicker` (0017)
- **Layout & type:** `Box` / `Flex` / `Grid` / `Section` / `Container` — every stack, row, card grid, gap (0020) · `Text` / `Heading` for any text (0021)
- **Display:** `Badge` / `Card` / `Inset` / `Progress` / `Spinner` / `Skeleton` (0022) · `RadioGroup` / `CheckboxGroup` / `SegmentedControl` for grouped controls (0022)
- **Sections:** `PanelSet` + `Panel` for **any** set of tabs, and for titled sections as list-detail / accordion / document / wizard / timeline / columns (0098) — see below. There is no standalone `Tabs` component.
- **Menus & triggers:** `ItemActions` + `ItemActionsTrigger` for **a list row's actions** (see below) · `DropdownMenu` for any other actions menu — a card's overflow, a button's options · `ContextMenu` for a right-click menu · `Popover` for a small transient surface · `Tooltip` for a label on hover · `IconButton` for an icon-only trigger or affordance (0008)
- **Objects & modals:** `Form` (schema-driven, `Field<T>[]`) to edit an object, `ObjectViewer` (same schema) to display one (0023) · `Dialog` / `AlertDialog` for modals and destructive confirms, `ConfirmDeleteDialog` when the user must type the name to confirm (0008)
- **Messages:** `notifications` prop / `useNotification()` · `toast()` · `Callout` — see [Messages](#messages--pick-by-where-it-sits)

**This list is the common set, not the inventory.** Before hand-rolling any interactive surface, read `src/_internal/components/ui/` — the kit grows faster than this page, and the primitive you want is usually already there. A menu is the one most often rebuilt by hand: a `useState` + a `useEffect` adding `mousedown`/`keydown` listeners to `document` + an `absolute z-50` panel of `<button>`s is always `DropdownMenu`, which already portals out of scroll containers and brings the focus trap, roving arrow-key navigation, `role="menu"` and `aria-expanded` that the hand-rolled copy silently lacks.

### `ItemActions` — a list row's actions, on every device

A row's actions are written once, as data, and `ItemActions` draws them for the device. Under a mouse, the `⋯` appears on hover and opens a `DropdownMenu`. Under a finger (and at compact width), the `⋯` opens a bottom action sheet titled with the item's name, touch-and-hold anywhere on the row opens the same sheet, and actions marked `swipe` are also revealed by swiping the row left. Wrap the row (it carries `group`), and put `<ItemActionsTrigger />` in it where the `⋯` belongs:

```tsx
<ItemActions
  label="Topic actions"
  title={topic.name}
  actions={[
    {
      id: 'pin',
      label: isPinned ? 'Unpin' : 'Pin',
      icon: isPinned ? KeepOff : Keep,
      onSelect: () => onPin(topic.id),
      swipe: true,
    },
    { id: 'done', label: 'Done', icon: Check, onSelect: () => onDone(topic.id), hidden: !canBeDone },
    {
      id: 'delete',
      label: 'Delete',
      icon: Delete,
      destructive: true,
      onSelect: () => setConfirmOpen(true),
      swipe: true,
    },
  ]}
>
  <TopicRow topic={topic} onClick={open} trailing={<ItemActionsTrigger icon={MoreVert} />} />
</ItemActions>
```

- **The trigger already stops its press** from selecting the row and from starting a long press — no `stopPropagation` at the call site. The `click` that ends a long press or a swipe is swallowed, so the row doesn't also open.
- **`label` names the trigger** ("Topic actions"); **`title`** heads the sheet so the user sees which item it acts on. `hidden` leaves an action out without building the array conditionally.
- **An action that asks first** (delete) opens its `AlertDialog` from `onSelect`, as with `DropdownMenuItem`; keep the dialog beside the row.
- **`swipe: true`** on the one or two actions used most — the rest stay in the sheet. Swiping the row **left** reveals them, as on iOS: separate bordered boxes beside the row, in the actions' order (put a destructive one last). There is no right swipe. A swipe only reveals the buttons; the user still taps one, so a stray swipe never deletes anything. Only on a touch screen; a tap on the open row, a touch elsewhere or a scroll closes it.
- **How the `⋯` hides is the trigger's choice:** `idle="collapse"` gives its space back to the row under a mouse until the row is hovered (the label reflows on hover; `fade`, the default, keeps the space); `touch="hidden"` takes it off a touch screen, leaving touch-and-hold and swipe as the way in. A hidden `⋯` stays reachable by a screen reader and a keyboard. Use `touch="hidden"` only when the list's rows plainly invite a touch — people don't guess that a row holds more.
- **`ItemActions` renders a `display: contents` wrapper** (a real box once it can swipe), so the row keeps its place in the list's flex or grid — but in a `<ul>`, put it inside the `<li>`.
- **Never a hand-rolled swipe-to-reveal.** On its own a swipe has no keyboard or one-tap equivalent (WCAG 2.5.1) and fights the list's scroll; `swipe` on an `ItemAction` keeps the same action in the sheet and menu.

These share a `size` / `radius` / `clearable` / tint prop vocabulary (0016–0022). Layout (0020) and typography (0021/0031) primitives are closed-enum (`gap="4"`, `role="body"`) — prefer them over `const s`. `Text`/`Heading` take no `size`; pick the style by semantic `role` (`display` | `title` | `heading` | `subheading` | `body` | `label` | `caption` | `footnote`).

### `PanelSet` — one set of sections, any layout

When a page shows titled sections one at a time or side by side, write them once as `<Panel id title>` children of `<PanelSet view="…">` instead of assembling `AccordionItem`s or a hand-rolled tab strip. Change the layout by changing `view`: `tabs`, `list-detail`, `accordion`, `accordion-horizontal`, `document` (one page with a table of contents), `wizard`, `timeline` or `columns`. Every view already has a phone form; to use a _different_ view on the phone, pass a breakpoint object, as `Grid` does.

```tsx
<PanelSet view={{ initial: 'accordion', md: 'tabs' }} syncUrl>
  <Panel id="profile" title="Profile">
    …
  </Panel>
  <Panel id="billing" title="Billing" badge={unpaid}>
    …
  </Panel>
  <Panel id="danger" title="Danger zone" hidden={!isOwner}>
    …
  </Panel>
</PanelSet>
```

- **`Panel` must be a direct child** (arrays, fragments and `cond && <Panel/>` are fine). Never wrap it in a component of your own — use `hidden` to leave one out. `title` is a plain string; `caption` takes JSX for a richer visual label. `badge`, `icon`, `description`, `status` (`complete` / `error` / `warning`), `disabled` decorate it.
- **`syncUrl`** keeps the open section in `?panel=` so a link lands on it; `syncUrl={{ param: 'tab' }}` names the param (two sets on a page need two names), `history: 'push'` lets browser Back step through a wizard. Never hand-roll `useSearchParams` for a tab.
- **Per-view settings go in `options`, keyed by view:** `options={{ wizard: { onNext, onComplete, finishLabel }, accordion: { multiple: true }, columns: { columnWidth: 'lg' } }}`. A wizard step blocks Next with `<Panel canAdvance={valid}>`; code inside a panel reaches the set with `usePanelSet()` (e.g. `next()`). Steps that carry their own buttons use `wizard: { footer: false }` with a controlled `value`.
- **Tabs in a full-height region** (an Aside, a split pane, an editor): `tabs: { fill: true }` — the strip stays put and each body takes the rest (`flex-1 min-h-0`; put your own scroller inside). `tabs: { actions }` puts controls at the end of the strip's row; `aria-label` on the set names the tab list when two are on screen.
- **Panel bodies remount when the view changes**, so form state inside a panel belongs in the feature's store.
- `columns` is a layout: moving cards between columns is the feature's job.

**Refactor trigger:** titled sections built from `AccordionItem`s, or a hand-rolled step row / tab strip, is a `PanelSet`. Keep a bare `Accordion` for a single "show more" disclosure.

### Messages — pick by where it sits

Ask what the message is about, and whether it stays until the cause is gone.

| The message is…                                                                                                  | Use                                                                                               |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| A **state** of the whole page, panel or dialog (a failed load or submit, read-only, gated, a change in progress) | **Pinned notification:** `notifications` prop of `Page` / `DialogContent`, or `useNotification()` |
| **News** that comes and goes on its own (saved, copied, sent)                                                    | **`toast()`**                                                                                     |
| About **one part** (a field, row, card, step)                                                                    | **`Callout`**, inline where it applies                                                            |
| A page that failed to load at all                                                                                | `<Page error>`                                                                                    |

- **Pinned notifications** sit between the header and the content and stay while you scroll. Pass `notifications={[cond && { type, title, message, actions }]}` (falsy entries are skipped), or call `useNotification({ type, … })` from any component inside the surface — a component that only drew a bar becomes a hook. `type` is `info` | `success` | `warning` | `error`; `title` and/or `message` are required; `actions` is `{ label, handler, icon?, busy? }[]`. **Several are fine:** the area orders them (error first), fits them to a quarter of the surface and folds the rest behind one row. Give it a stable `id` to dedupe, and `closable: true` (with `id`) for news the user can be done with — never for a state they still have to act on. Inside an `Aside`, a hook lands in the Aside; a page with no `<Page>` places `<NotificationArea />` itself.
- **`toast()`** — an **event**, never called in render. `toast({ type, title, message?, actions?, id? })`. The same `id` replaces the toast in place. Errors stay until closed; an action is a shortcut for something reachable elsewhere.
- **`Callout`** — **inline** and quiet: `<Callout type="warning" title="…" actions={[…]}>message</Callout>`. The compound `Callout.Root color` + `Callout.Text` form stays for hints; it is a `status`, so pass `role="alert"` on one the user must notice. Never a substitute for a pinned notification.
- A page's **initial** load failure is none of these — it is `<Page error>` (see [Error handling](#error-handling)). Never hand-roll a message: a tinted/bordered `div`, or a red `Text` (`className="text-destructive"`), is always one of the three.

### Icons

Render via `<Icon icon={Storage} size="sm" />` from `@internal/ui` with an icon constant — never an icon as JSX (`<Storage size={15} />` ❌).

- **Import every icon from `@/icons`** (`src/icons.ts` — Material Symbols rounded, inlined, tree-shakeable), never `@internal/ui/icons` in feature code. Weight is W400; append `W100`…`W700` for another (`WarningW700`).
- **Adding an icon:** import it from `@/icons`, then run `npm run icons:generate`. Never hand-edit the registries or hand-write an SVG `path` — a wrong path still typechecks and renders the wrong glyph. The name must exist in Material Symbols (rounded), or the generator fails naming the offender.
- `size`: `'xs'` (12) | `'sm'` (16) | `'md'` (20, default) | `'lg'` (24) | `'xl'` (32), or raw px. Interactive icons: wrap in a `<button>`; no `onClick` on the icon.

### Dark mode

Class-based (`@custom-variant dark` in `src/styles/index.css`); `ThemeContext` toggles `dark` on `<html>`, persists to `localStorage`, defaults from `prefers-color-scheme`.

**Style with semantic tokens, not raw palette + `dark:` pairs** — tokens flip per mode. Raw palette only for genuinely one-off non-themed colors, still with its `dark:` variant.

- **Surfaces:** `bg-surface` / `bg-surface-sunken` / `bg-muted` — not `bg-white dark:bg-zinc-900`, `bg-zinc-100 dark:bg-zinc-800`
- **Ink:** `text-foreground` / `text-muted-foreground` / `text-subtle-foreground` — not `text-zinc-900 dark:text-zinc-50`, `text-zinc-500`, `text-zinc-400`
- **Lines & accents:** `border-border` · `bg-primary text-primary-foreground` (not `bg-blue-500 text-white`) · `text-success` / `text-destructive` (not `text-emerald-500` / `text-red-500`)

**Every action color is a _pair_ — `X` is the fill, `X-foreground` the ink on that fill;** pick by what's behind the text. `text-destructive-foreground` (white) on a filled `bg-destructive`; `text-destructive` on a neutral surface (`bg-surface`, `bg-muted`, transparent); `text-destructive-subtle-foreground` on a tinted `bg-destructive-subtle`. Same for `primary` / `success` / `warning`. `text-destructive` on `bg-destructive` is red-on-red in **both** modes.

### Theming — override tokens at project level

Token **values** live in `src/_internal/styles/themes/light.css` / `dark.css` — read them for token names, **never edit them to retheme**. A retheme is a project-level override appended to `src/styles/index.css` below the `project overrides` line (same selector and specificity, later in the cascade). Primary/ring follow the **brand ramp**: recolor the accent by redefining `--color-brand-50…950` in `@theme`, not by repointing `--color-primary-*`.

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

Two pieces of compact chrome are tokens too — set the token, never restyle the component:

- `:root { --nav-ribbon-style: glass; }` floats the NavRibbon bar as a translucent pill (default `flat`).
- `:root { --nav-sidebar-compact: screen; }` gives the Sidebar the whole content region on a phone instead of the default `drawer` (see [NavSidebar at compact width](#navsidebar-at-compact-width)).

Token **names** never change — only values; a new name would need registering in the framework's `tokens.css`, so reuse an existing token.

### `type` vs `interface`

`type` for all feature code. `interface` is reserved for `_internal` (props `extends ComponentPropsWithoutRef<...>`), so it signals a primitive wrapper.

## Served under a path (RFC 0117)

A project's web apps share **one address**: `web` is served at `/`, and `web-<name>` at `/<name>`. Your app may therefore live under a path, never assume it is at `/`.

- **Never hard-code `/` for your own static files.** Resolve them with `withBase('logo.png')` from `@internal/lib` (an `<img>`, a `fetch` of a file in `public/`, a manifest or worker URL). `/api`, `/ws` and `/files` stay absolute — they belong to the server, not to your app. Lint enforces it (`sapilon/no-root-relative-static-url`); never disable the rule.
- **Routes are relative to the app.** The router's basename already includes the path (`bootstrap` adds it), so `<Link to="/tasks">` and `navigate('/tasks')` are right as written. For a full-page navigation to your own route use `withBase(…)`, and read the current route with `appPathname()` rather than `location.pathname`.
- **One origin means one `localStorage`.** Prefix your own keys with the app name (`web-admin:filters`) when the project has more than one web app. The platform's keys (session, theme, text size, language) are shared on purpose.
- **The home app must not route under another app's name.** If `web-admin` exists, the home app has no route at `/admin` — the server answers that path before the home app's router sees it. Checkup flags it.
- **Folders named `web-api`, `web-files`, `web-assets` and `web-ws` are refused** — those paths belong to the server.

## Features

A **feature** is a vertical slice: a folder (`src/features/<name>/`) and a URL segment (`/<name>`, `/api/<name>`) owning its pages, i18n, Zustand state, lib and types.

**Introduce one when two or more hold** (only one → an existing feature or `src/components/`): a distinct backend entity with CRUD (`/api/<name>`); a top-level nav item; its own pages (list / detail / create-edit); its own i18n namespace; its own Zustand store; a non-technical user would name it as a thing the product "has". **Rule of thumb:** "this **is** a Foo" → feature; "this **adjusts** / is used **by** Foo" → existing feature or shared code (date-range picker → `components/`; dark-mode toggle → `app/`).

### Feature anatomy

```
features/invoices/
  pages/
    invoices/Invoices.tsx              ← list page (folder kebab, file PascalCase)
    invoice-detail/InvoiceDetail.tsx   ← detail/edit page
  components/        ← used only inside this feature
  lib/               ← one function per kebab-case file + index.ts barrel
  i18n/              ← en.json
  store.ts, types.ts, constants.ts   ← Zustand store(s); types; STATUS_STYLES, BREADCRUMBS, defaults
  sample-data.ts     ← Design stage only: the feature's sample records (see "Sample data in Design")
  index.ts           ← public API barrel
```

Pages always live at `pages/<page-name>/<PageName>.tsx`, never directly under `pages/`. Add folders by need — no empty placeholders.

- **lib:** one function per kebab-case file, re-exported from `lib/index.ts`; import from `./lib`, never individual files. No flat `actions.ts`. The barrel is the feature's list of helpers — read it before writing a new one, and add the export line in the same change as the file. A `lib/index.ts` that _defines_ functions instead of re-exporting them is a defect: split it into one file per function and leave the barrel holding only `export` lines.

### Sample data in Design

Before the project has a backend (the Design stage), a feature's records are sample data:

- They live in `features/<name>/sample-data.ts`, typed with the feature's own `types.ts`.
- Only the feature's `store.ts` imports that file. Pages and components read the store.
- The store's actions keep the names and signatures they will have with a real api (`init`,
  `create`, `update`, `remove`), returning promises, so no page changes when the data becomes real.

When the feature gets its backend, the store calls the generated client instead and
`sample-data.ts` is deleted. A `sample-data.ts` that still exists means that screen is not on
real data yet.

### Every route has its own page folder, named after its path

Every `<Route>` that renders a page (anything but a `<Navigate>` redirect) renders `features/<feature>/pages/<page-name>/<PageName>.tsx`, where `<page-name>` is the page's **own path segment** — not the feature's name, not its title. Inner routes of a page hosting its own `<Routes>` (a workspace shell) follow the same rule, whichever feature the inner page belongs to:

- `/invoices` → `invoices/pages/invoices/Invoices.tsx`
- `/workspace/history` (inner) → `workspace/pages/history/History.tsx`, beside the shell's own `workspace/Workspace.tsx`
- `/workspace/invoices` (inner) → `invoices/pages/invoices/Invoices.tsx`, imported by the shell from the `invoices` barrel
- `/requests` rendered by `support` → `support/pages/requests/Requests.tsx` (the feature folder may differ from the path; the page folder may not)
- `/invoices/:id` → `invoices/pages/invoice-detail/InvoiceDetail.tsx` (a `:param` makes it the entity's detail page)
- `/invoices/new` → `invoices/pages/new-invoice/NewInvoice.tsx`; a page that both creates and edits serves `new` and `:id` as `invoice-detail`
- `/stores/:storeId/settings/theme` → `stores/pages/store-theme/StoreTheme.tsx` (under an entity scope, prefix the entity and drop grouping segments)

**Name the component after its folder** (`invoices/Invoices.tsx` exports `function Invoices()`; the barrel or feature router aliases it `InvoicesPage`) — never a `Page`/`SubPage`/`Screen`/`View` suffix in the file. **One path per page:** a second URL (an alias, an old path kept for saved links) is a `<Navigate … replace />`, never a second `<Route>`; when a path changes, rename the folder and export in the same change and keep the old path as a redirect. **No orphans:** a `pages/<name>/` no route renders is dead code. A page rendered in place of the shell (landing page, onboarding gate) is not an orphan and is named after the page; part of another page (an aside, a tab, a wizard step) is a sibling file of that page; view state that never reaches the URL gets no page folder.

`src/app/page-folders.test.ts` enforces this section — run the tests after adding or moving a route; each failure names the folder it expected. Pages rendered in place of the shell go in its `SHELL_PAGES` list.

### The barrel (`index.ts`) is the public API

The only entry point other features and `src/app/` may import from; anything not re-exported is private. Never reach into internals (`@/features/invoices/store` ❌) — to share across features, promote to `src/components/`, `src/types/` or `_internal/`.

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

Consume with a selector — `useInvoiceStore((s) => s.invoices)`; outside React, `useInvoiceStore.getState()`. State + actions together in `store.ts`. `lib/` must not import the store — the store calls `lib/`. Derived values go in selectors or `lib/`, not extra state fields.

## Layout & styling

**The shell is shared:** `src/components/layout/Layout.tsx` composes the primitives from `@internal/components/layout` (`Sidebar`, `PageHeader`, `Main`, `Aside`, `Page`, …). `<Page>` is the page pattern — `PageHeader` over `<Main>` plus an optional `<Aside>` — so feature pages never assemble it.

**Padding is on by default** on `Main`, `Sidebar`, `Aside`, `Page` — no `padded`, no inline `px-*`. Pass **`flush`** only for edge-to-edge content (chat, canvas); `Aside`'s equivalent is `setAsideFlush(true)`; `Main`'s `fill` bypasses the scroll area for panels managing their own layout. `fill` still reserves the compact nav bar's room at the bottom (and the compact action bar's, while a page shows one), so a full-height grid or canvas is never cut off by them — **never add your own bottom padding for the nav bar**, and never `min-height` a cell to push it clear (in an `auto-rows-fr` grid that grows every row instead, which is the opposite of what was asked).

### The boot loader

Until the app mounts, the boot loader covers the screen with the app's splash logo, and rings grow out of it once a boot runs past five seconds. The logo is `public/splash-logo-light.png` or `splash-logo-dark.png` (216 × 216, one per theme, made on the studio's Icons page), falling back to `android-chrome-512x512.png` when the app has none. It waits for `appInit`. To keep it up for the first screen's data too (loaded in `App`'s mount effect), wrap that load in `holdBootLoader(promise)` from `@internal/lib`, e.g. `holdBootLoader(Promise.all([initProject(), initAccess()]))` in `useAppInit`. That way the logo hands over to a finished screen, not a page of spinners. A hold is capped at 20 s, and a later load never brings the loader back. Hold only what the first screen can't draw without; everything else keeps its own skeleton.

### Compact is `md:`, not `sm:`

**The shell switches to its phone form below 768px** — `md:` in Tailwind, the one breakpoint that matters here. Below it the nav becomes a bottom bar, the Sidebar becomes a drawer or a screen, the Aside becomes a full-screen page (back button, over the nav bar), and a page's primary actions move to the bottom bar. So a mobile/desktop split writes `md:`; `sm:` (640px) puts the change 128px early and leaves a band where the app is in its phone layout wearing its desktop styling. Write the phone value as the base and let `md:` restore the desktop one (`w-10 h-10 md:w-9 md:h-9`), which is also the order the kit's own primitives use.

**A phone is portrait-only.** That compact form is drawn for an upright screen, and the kit holds the app there: the manifest asks for `"orientation": "portrait"`, `bootstrap` tries a real orientation lock, and where the browser refuses one (every plain tab, and all of iOS) `<OrientationGate>` covers the app and asks for the phone back. So there is no landscape phone layout to design, and no `(orientation: landscape)` styling to write — a tablet or a desktop window never sees the gate and keeps every width it has today.

**Sidebar:** `bg-surface-sunken`, `border-r border-border` in light (borderless dark); collapses to icon-only (`w-14`) with `Tooltip` labels; active item `bg-primary text-primary-foreground` via `NavLink` `isActive`.

**NavPanel** (`navMode="sidebar"`): collapsing hides `brandSlot` and `navBottomSlot` and reduces each remaining row to a centred icon with a `Tooltip`. Its app-owned foot rows (`navBottomSlot`, `userSlot`) take their geometry from **`navPanelItemClass({ collapsed })`** (`@internal/components/layout`), with `collapsed` from `useLayout().isNavPanelCollapsed` — never re-typed row classes, which keep their labelled width when the panel collapses.

**The compact nav drawer closes itself** on any route change and when the user picks an item in the `<Sidebar>` body (a link, button, or `role="button"`/`option`/`treeitem` row); inputs, menu triggers (`aria-haspopup`), expanders (`aria-expanded`) and controls that `stopPropagation` keep it open. Don't close it from page code; mark a region `data-drawer-keep-open` only when picking there should leave the list visible.

**App chrome is not page content.** The nav sidebar, app bar, brand and user menu belong to the shared `Layout` — a page never builds its own (no fixed-width bordered `div` as a sidebar, no page-level app bar, no second brand). A design mock's left nav column **is** the app's existing sidebar: edit the nav items, build only the content region. Master/detail inside one page is `<Main>` + `useAsideContent(selected ? <Panel … /> : null)`, or a two-column `Grid`/`Flex` of `Card`s — never a hand-rolled or copied `Sidebar`. Custom chrome only when the user asks for it in words.

### Accessibility — keep the kit's WCAG 2.2 promise

The kit meets WCAG 2.2 AA, and AAA for contrast (via High contrast), touch target size, focus appearance and motion — the help page _Accessibility_ (`quality/accessibility` in the docs tool) tells users so, and lists what stays theirs. Code you write outside the primitives inherits none of it unless it follows these:

- **Target size is keyed to the pointer, not the width** — a tablet is still a finger. A control that can grow takes `pointer-coarse:min-h-11` (44px under a finger, desktop size under a mouse); one that must stay small (a checkbox-sized toggle, a close ×) takes the `hit-area` utility, which grows the tap area to 44×44 without moving anything. Never `md:` for a target size.
- **A control shown on hover must still be visible on a touch screen** — a finger has no hover. Never `opacity-0 group-hover:opacity-100`: under a finger that is an invisible button still taking taps. Use the `hover-reveal` utility instead (with `group` on the row), which hides only where hovering is possible and reveals on the row's hover, keyboard focus and an open menu; `hover-collapse` does the same and gives the space back while hidden. A row's `⋯` menu is `ItemActions`, which does this already.
- **Focus:** never `outline-none` without a replacement (`focus-visible:ring-2 focus-visible:ring-ring`, `ring-inset` inside a menu or list), and never a faded ring (`ring-ring/30`) — the ring must be solid to reach 3:1.
- **Names and keys:** every icon-only control has an `aria-label`; a `Checkbox`/`Switch`/`Radio` has `label` or `aria-label`; a clickable row or card is a link or button, or takes `tabIndex={0}` and handles Enter and Space. Pass a custom field's `id` and `aria-describedby` through, as the kit's inputs do, so `Form` can wire its label and error.
- **Colour:** ink and borders from semantic tokens only — High contrast retunes the tokens, so a raw palette colour keeps its default contrast in AAA mode. Never convey a state by colour alone.
- **Motion:** decorative animation takes `motion-safe:`; the OS _Reduce motion_ setting already stops the kit's own.

### Naming layout regions

Every region of the app shell has **one name**, used identically by the agent, by users ("put the form in the **Aside**") and in the DOM. Users learn the names from the help page _Naming what you see_ (`getting-started/naming-what-you-see` in the docs tool) and use them verbatim — keep them. Left to right:

- **Layout** — the whole shell; its optional app-wide top bar is **HeaderBar**, with **HeaderNav** inside.
- **NavRibbon** (icon rail) or **NavPanel** (labelled panel) — the primary nav, one picked by `navMode`; the NavRibbon becomes a bottom bar at compact width.
- **NavSidebar** — the contextual section (the tree, the list), filled by `<Sidebar>`; at compact width a **NavDrawer**, or the whole content region in screen mode (same `data-component`, `data-part="screen"`). `NavPanel` _replaces_ it: `Layout` gates both Sidebar placements on `!isNavPanel`, so a page's `<Sidebar>` renders nothing in that mode.
- **Page** — **PageHeader** (title row, breadcrumbs, actions), then the **NotificationArea** (pinned notifications, when there are any), over **Main** (the content). An Aside and a dialog have their own NotificationArea under their header / at the top.
- **Aside** — the pinnable detail panel on the right; a full-screen page with a back button at compact width, covering the nav bar.
- **Ask** — the app's AI assistant, when it has one: `Layout`'s `ask` entry is the first nav item (`data-part="ask"`; a round floating **AskButton** at compact width), and `askPanel` is drawn in the **AskLayer** — a non-modal panel on the right edge above the Aside, a full-screen sheet on a phone. The app owns the panel's content and its header; never hand-roll a floating AI button or a second panel.

**Tag every chrome component** so the DOM reads the same way: **`data-component="<ComponentName>"`** (PascalCase, matching the export) on the root; **`data-part="<kebab-region>"`** on meaningful wrappers, mirroring the `const s` keys (`s.body` → `data-part="body"`) and unique within the parent, so selectors scope (`[data-component="Layout"] [data-part="content"]`). Keep both in production builds — they make a live session's bug report readable. A component with two presentations (`NavRibbon`'s rail + bottom bar, `Aside`'s panel + page) tags **both** with the same `data-component` and different `data-part`; a primitive standing in as a region root must forward the tags (see `ScrollArea`), or they are silently dropped.

The tags serve debugging and conversation, **not test selectors** (see [Testing](#testing)) **and not CSS selectors**: a `[data-component="…"] input { … }` rule in `src/styles/index.css` is styling at a distance, it fights whatever the primitive sets, and it breaks silently the moment the tag moves. Style a component where it is rendered — a `className` on the primitive, or `const s` in its own file. **Give every landmark an `aria-label`** when more than one of its role can be on screen (`NavRibbon`'s `<nav>`s are `"Primary"` / `"Primary (compact)"`, `NavSidebar`'s is `"Section"`). Use `data-testid` only for a node with no accessible identity at all (a resize handle, a canvas).

### NavSidebar at compact width

On a phone the Sidebar has two presentations, and they are **not** two widths of one thing:

- **`drawer`** (default) — slides over Main with a scrim; tapping outside dismisses it.
- **`screen`** — takes the whole content region, as a list/detail stack does: picking an item goes to it, Back returns, and `SidebarHeader` grows a close button because there is no scrim to tap. The NavRibbon bar stays visible behind it, the way a tab bar does.

Set it app-wide with the `--nav-sidebar-compact` token (project overrides in `src/styles/index.css`), or for one page with `<Sidebar compact="screen">` — narrowest wins. **Only for a Sidebar the user picks from** (a list, a tree): a Sidebar of filters has no pick to carry the user onward, so a screen strands them where the drawer's tap-outside was the way out.

A full-width **drawer** is never the answer here: it keeps the scrim you can no longer see, the swipe as the only escape, and it covers the nav bar.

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
- A `className` on a primitive **tweaks** it (`<Button className="w-full">` keeps variant and size) — but `cn` is tailwind-merge, so a class in a group the primitive already sets (text color, background, padding, radius) **silently replaces** it. Never pass a color class to a primitive that colors itself: `<Button variant="destructive" className="text-destructive">` (or `AlertDialogAction`) renders red-on-red. Retint by prop or token override.
- For no kit styling at all (icon-only affordances, drag handles, card-shaped options), say so: `<Button unstyled className={s.dragHandle}>`.
- Predictable variants go **inside** `s` (`s.stat.change(positive)`) — never `cn(s.key, extra)` at the call site. Never a separate `.css` or `styles.ts` file.
- Variant maps (status colors): typed `Record<Union, string>` in `constants.ts` using `-subtle` token families; fixed domain palettes use the topic primitives in `_internal/styles/primitives.css` (RFC 0010 §4.1) — never ad-hoc inline colors.

## Authentication

**Sign-in is already provided.** `src/app/app-init.ts` starts sign-in with `startLogin` (authorization code + PKCE), `login-callback` finishes it with `completeLogin` for a session token, and the api's `_internal/features/auth` validates that token — signature and expiry — on every request. A session lasts `SESSION_TTL_SECONDS` (12 hours by default); when it lapses, `_internal`'s fetch wrapper trades the `HttpOnly` refresh cookie set at sign-in for a new session at `/auth/refresh` and resends the call, so users stay signed in for `REFRESH_TTL_SECONDS` (30 days; `0` turns it off). Only when that is refused does the app sign in again, by itself. Don't store the session or refresh token anywhere yourself — the token store in `_internal/lib/session-token.ts` is the only one. "Add login" / "implement authentication" is **never** a new login page, a `users`/password table or a second token scheme — build on what exists: which routes need a session, what happens after first sign-in, the app-local `users` row keyed off the session.

**On the Build Server (and in local dev) a test-user page stands in for sign-in, by design.** The sandbox sets `VITE_DEV_BYPASS_AUTH=true` and `VITE_DEV_EMAIL` (the owning user), so with no session `appInit` shows the dev sign-in page from `@internal/components/dev-sign-in`, where the user picks themselves ("You", listed first), an existing test user or a new one, and `POST /api/auth/test` (served only when the api runs with `NODE_ENV=dev`) mints the session. The sandbox api has no OIDC config for the real redirect.

- **Several users at once:** each browser tab, and each frame of the preview's side-by-side view, keeps its own session. `?dev-as=<email>` signs a tab in as that user directly. This is how the user tries an invite, a shared record or "only the owner can edit" before publishing.
- **Session code goes through the token helpers** from `@internal/lib`: `getToken()`, `setToken()`, `clearToken()` and `endSession()` (logout). Never `localStorage['token']` — under dev sign-in the token isn't there.
- **Never** set `VITE_DEV_BYPASS_AUTH=false`, remove the dev sign-in, or build a login page to "fix" or "test" login — the preview stops booting.
- Asked how login works: the Build Server preview shows the test-user page; the real sign-in screen, and signing out and back in through it, first run on the Rehearsal Server, so test that journey there (help page "The servers").
- **Roles and permissions come from the access plugin** (RFC 0112), not the session. Hide UI the api would refuse with `useAccess().can('edit', 'report/42')` or `<Can action resource>` from `@internal/components` — cosmetic only (nothing shows until access has loaded); the api decides. Never read `session.roles` to authorise, and never add an `is_admin` flag.
- **Trying a role on the Build Server:** the test-user page shows each user's roles and creates a new test user into a role ("New test user as Finance"); `?dev-as=<email>` signs a tab in as that user, so two roles can be compared side by side.
- **An app with an admin area** mounts `AccessEditor` (`mode="app"`) from `@internal/components` there, fed by `accessApi` from `@internal/lib` (roles, members, per-person statements, `check`). It shows the roles the builder declared as read-only and lets the app's admins add their own; the api enforces every guardrail. To list, invite, suspend and give roles to the app's people too, mount `PeoplePanel` beside it with `accessPeopleTransport()`.

### Public pages

A page someone opens **without signing in** — a customer accepting a quote, booking a slot, checking a ticket — goes under `/public/`. `app-init.ts` boots those paths without sign-in (a session already in the tab is kept, never required), and `App.tsx` renders them in `PublicRoutes`, outside `Layout`: add the route there, never in the signed-in `<Routes>`.

- **Render through `<PublicPage title brand logo error>`** from `@internal/components`: one column, the business's name and logo, no navigation, and the same `ErrorState` handling as `<Page>`.
- **One document per link, never a list.** The link carries an unguessable share token (`/public/quotes/<token>`), and the page loads only what that token resolves to. Never put a record id in a public URL, and never show other records.
- Page folders follow the usual rule; the `public` segment names no page (`/public/quotes/:token` → `pages/quote-detail/`).
- **Nothing signed-in leaks in:** no `useAccess`, no account store, no tour. A public page that needs the user's own data isn't a public page.

## File uploads

Browser uploads to the File service (RFC 0073) go through **`uploadFile` from `@internal/lib`** — never hand-rolled `fetch`/XHR. Pass it the app api calls wrapping the plugin's `createUpload`/`completeUpload`, plus `onProgress`, and mirror the server's `maxSizeMb`/`allowedContentTypes` for instant feedback (the server still enforces both); its JSDoc (`src/_internal/lib/upload-file.ts`) shows the full call.

**In a rich text field, uploads are opt-in:** `RichTextEditor` (and the app's `RichTextField`) takes `uploads` — `['image']`, `['file']` or both — and offers **nothing** by default. Add a kind only where the requirement asks the field to take a picture or an attachment; a description or notes field is plain rich text. There is deliberately no "image by URL" item.

## Push notifications

The browser half of the Notifications service (RFC 0107) is **`enablePush` / `disablePush` /
`pushSupport` from `@internal/lib`** — never hand-rolled `pushManager.subscribe` or device
registration. Ask permission from a user action (`Notification.requestPermission()`), then call
`enablePush()`; call it again on each start while permission is granted (it refreshes the
device), and `disablePush()` on sign-out. `pushSupport()` answers `'needs-install'` on iPhone
Safari outside the Home Screen app: say so instead of offering a switch that can't work.
`public/sw.js` already shows what arrives — don't add a second push handler. When the project has not
turned the Notifications service on, `pushSupport()` answers `'unavailable'`: offer no switch.

## Live updates

The browser half of Live updates (RFC 0134) is **`useLive` / `subscribe` from `@internal/lib/live`**
(that subpath, like audio) — never a hand-rolled WebSocket. Refetch on events and on reconnect:
``useLive(`board/${id}`, refetch, { onReconnect: refetch })`` (`null` listens to nothing; an inline
callback never resubscribes). `useLive('me', …)` hears the signed-in account's own channel. The hook
returns `{ status }` (`connecting` | `live` | `offline`); a channel the person may not hear stays
`offline`, and with the service off nothing connects. Never poll on an interval while Live updates is on.

## Quick help tours

A tour shows people around the app: a card with a caption, and a large pretend pointer that glides
to a control, "clicks" it, and goes where that control goes. `TourHost` is already mounted in
`src/app/App.tsx` and remembers, per person and across devices, who has seen which tour.

- **When:** a first-run tour for the app's main places, and a feature tour when a feature is easy
  to miss. Don't write a tour for a page that explains itself.
- **One tour per file:** `src/features/<feature>/<id>.tour.ts`, exporting `defineTour({...})` from
  `@internal/components`. List it in `src/app/tours.ts` (the `TOURS` passed to `<TourHost>`). Pass
  `userSince` to `TourHost` when the app knows when each person joined.
- **Always write both versions.** `desktop` and `mobile` are separate step lists, because the way
  to a place differs on a phone (the menu button first, the bottom bar). `mobile: false` only when
  the feature isn't on a phone. Reuse the array when they really are the same.
- **A step:** `target` is an anchor. `after: { navigate: '/tasks' }` is what a link would do (the
  app's own navigation, never a page load). `after: 'click'` fires a real click, only for controls
  that open something: a menu, a tab, the drawer. `before` sets up a step that starts somewhere
  else. Leave `after` out to only point. `optional: true` when the target can legitimately be
  missing (a role hides it, nothing is there yet): the card then shows its text without a pointer
  or the development "Step skipped" notice.
- **A tour never changes data.** No step clicks save, submit, send, delete, publish or pay. The
  engine refuses forms, submit buttons and destructive kit actions; mark anything else risky with
  `data-tour-no-click`.
- **Anchors:** prefer the kit's, drawn on every presentation of the control: `nav:<href>`,
  `page-action:<name>` (also `sidebar-` / `aside-action:`), `page-actions-more` (the `⋯`),
  `panel:<id>` (a `PanelSet` tab or section), `tree:<id>`, `nav-drawer` (the phone menu button),
  `ask`, `user-menu`. An action needs a `name` to get one. Add your own with
  `data-tour="kebab-name"` — never with a `:`, which is the kit's.
- **Text:** the `title` is a few words. The `body` is a sentence or two that works without seeing
  the pointer, naming controls by their visible label ("Open **Tasks** in the menu").
- **Starting one:** a link with `?tour=<id>` on any route, `startTour(id)`, or the tour's
  `trigger` — `{ firstRun: { since } }` plays once for people who joined on or after that date;
  `{ announce: { from, until? } }` offers it in the notification area to people who were already
  using the app; `'link'` only plays when asked. `useTours()` lists them for a help page.
- **After a feature's first use:** a `'link'` tour the feature offers itself with
  `startTour(id, { once: true })` — it plays only if this person has never seen it (finished,
  skipped or declined) and not under `?tour=none`. Call it once the thing the tour points at is on
  screen and the person is idle (a request finished, nothing typed), not mid-task.
- **Tests:** `src/app/tour-anchors.test.ts` fails when an anchor a tour uses is gone. Add an e2e
  journey, `e2e/<feature>/<id>-tour.spec.ts`, that opens `/?tour=<id>&tour-speed=instant`, presses
  **Start** and **Next** to the end at 1280×800 and 375×812, and expects no "Step skipped" notice.
- **`?tour=none`** turns automatic tours off in that tab, for the preview while you work.

## Audio — voice features

Recording and playing speech goes through **`@internal/lib/audio`** (imported from that subpath, not
`@internal/lib`, so apps without audio don't bundle its worklets): `startMicPcm({ sampleRate: 16000,
onChunk, onLevel })` gives the microphone as 16 kHz PCM16 chunks and its level, `playAudio({ base64,
contentType })` plays a clip (`done`, `stop()`), and `createVad()` turns levels into `speech` /
`silence`. Start the mic from the click handler itself (Safari only starts audio from a gesture),
and say what to do when it throws `AudioStartError` (`reason: 'denied'` → how to allow the
microphone). Speech-to-text and text-to-speech come from the api's `ai.speech` (see api conventions);
never call a speech provider from the browser with a key.

## Error handling

Every api failure is normalized once (RFC 0072), in `src/app/http.ts`, into `ApiError` (`@internal/lib/api-error`): a guaranteed human-readable `.message` plus a `kind` — `'environmental'` (network/502-504), `'page'` (404/403/other 4xx, or a 500 on a GET), or `'call'` (4xx/500 on a mutation, 401). Pages and stores never special-case the raw shapes the generated client can produce.

- **Stores:** `error: string | null`, set from `errorMessage(err, fallback)` / `apiError.message` — never `String(err)`. **Never render a raw `error` object** in JSX.
- **Page-scoped failures** (failed initial load, 404/403): `<Page title="..." error={error} onRetry={init}>` renders the shared `ErrorState` **instead of** children — no hand-rolled error ternaries. A later failure on a loaded page is call-scoped: a pinned notification or a `Callout`, by where it sits ([Messages](#messages--pick-by-where-it-sits)).
- **An address no route matches** renders `<NotFoundPage>` from `@internal/components`: every `<Routes>` inside the shell ends with `<Route path="*" element={<NotFoundPage />} />` (one nested in a page too), so an unknown address never shows an empty page. Keep it last when adding routes; pass `homeTo` / `homeLabel` when the app's first page isn't `/`.
- Environmental failures (api unreachable, 502/503/504) and render crashes need no per-page wiring: `<ConnectivityGate>` and `<RouteErrorBoundary>` are mounted once in the shared layout.

## Regular expressions on user input

A regex that backtracks freezes the tab on a long paste, and the same check is usually copied into the api, where it blocks every request. Write validation regexes so no two quantified parts can match the same characters — e.g. an email is `/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/`, not `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. Checkup reports offenders as `sonarjs/super-linear-regex`: fix the ones that run on user input or api responses, and waive the ones that only run on text the project controls.

## Testing

Tests are keyed to features **by path** (RFC 0039): the Tests page maps each file to a feature and a layer from where it lives, so a test anywhere else counts toward nothing.

- **unit** — `lib/` logic, at `src/features/<name>/lib/<fn>.test.ts` beside the helper, run by `npm test` (vitest, node environment). Pure logic only: formatters, calculations, parsers, store-free helpers. Import `describe`/`it`/`expect` from `vitest`; no DOM, no component rendering, no real network — stub the generated client with `vi.mock('@/generated', () => ({ apiGetThings: vi.fn() }))`.
- **e2e** — a user journey, at `e2e/<name>/<journey>.spec.ts` in the workspace root (one folder per feature, never `e2e/<name>.spec.ts`), run by Playwright (`npm run test:e2e` from the root). Find elements by role and accessible name (`page.getByRole('button', { name: 'Save' })`), which checks the accessibility tree as a side effect — never `data-testid` or the `data-component`/`data-part` tags. Never `getByTitle`, CSS classes or XPath either: kit actions and icon buttons carry their `label` or `tooltip` as the accessible name, not as a `title`, and classes change with every restyle, so `getByRole('button', { name: 'Previous month' })` finds the same button and survives both. A journey is signed in as the owner by itself; one that needs a second user opens `/?dev-as=<name>@example.test`.
- **No component tests** for now: user-visible behaviour belongs to e2e.
- **When you edit a feature that has tests, leave them green** — run `npm test` before finishing.

## Adding a new feature

1. Create `src/features/<name>/` — minimum `pages/<page-name>/<PageName>.tsx`, `types.ts`, `index.ts`; add `store.ts`, `lib/`, `i18n/`, `constants.ts`, `components/` as required. Feature types stay here — never `src/types/`.
2. Export pages and public types/stores from `index.ts`.
3. Route in `src/app/App.tsx` (barrel imports only), nav item in `NAV_ITEMS` (`src/app/nav-items.ts`), i18n namespace in `src/app/i18n.ts` if it has translations.
