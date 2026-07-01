/**
 * Layout component barrel — import all layout primitives from here:
 *
 *   import { Layout, PageHeader, Main, Aside } from '@/components/layout'
 *
 * ─── Customization guide ────────────────────────────────────────────────────
 *
 * Every component below is re-exported from the `_internal` ui-kit layer.
 * To replace one with your own implementation:
 *
 *   1. Create the file in this folder, e.g. `src/components/layout/PageHeader.tsx`
 *   2. Build your component — you can import the internal one as a base:
 *        import { PageHeader as BasePageHeader } from '@internal/components/layout'
 *   3. Change the export below to point at your file instead:
 *        export { PageHeader } from './PageHeader'   // ← your version
 *
 * Any module that imports from `@/components/layout` will automatically pick
 * up your override without touching individual pages.
 *
 * ─── Components ─────────────────────────────────────────────────────────────
 *
 * Layout      — the app shell (ribbon + sidebar + content area). The version
 *               in `./Layout.tsx` is already project-specific: it wires up
 *               NAV_ITEMS and the user avatar. Customize it there.
 *
 * PageHeader  — breadcrumb row + page title rendered at the top of each page.
 *               Props: title, breadcrumbs, actions (right-side buttons).
 *
 * Main        — the primary scrollable content column inside the page body.
 *               Provides consistent padding, overflow, and flex sizing.
 *
 * Aside       — the sliding detail panel injected per-page via useAsideContent().
 *               Pages call `useAsideContent(<MyPanel />)` — the panel opens on
 *               mount and closes on unmount. No prop drilling needed.
 */

export { Layout } from './Layout'

export { Page, PageHeader, Main, Aside, Sidebar } from '@internal/components/layout'
