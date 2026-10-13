// RFC 0126 §8.2 — the anchors the kit draws on its own chrome, so a tour can point at a nav item,
// an action, a tab or a tree row with no hand-placed `data-tour`. Every presentation of a control
// (the rail and the compact bar, an inline action and its `⋯` item) carries the same name.

export type TourAnchorProps = { 'data-tour'?: string }
export type TourActionScope = 'page' | 'sidebar' | 'aside'

export const tourAnchor = {
  nav: (href: string): TourAnchorProps => ({ 'data-tour': `nav:${href}` }),
  action: (scope: TourActionScope, name?: string): TourAnchorProps =>
    name ? { 'data-tour': `${scope}-action:${name}` } : {},
  actionsMore: (scope: TourActionScope): TourAnchorProps => ({ 'data-tour': `${scope}-actions-more` }),
  panel: (id: string): TourAnchorProps => ({ 'data-tour': `panel:${id}` }),
  tree: (id: string): TourAnchorProps => ({ 'data-tour': `tree:${id}` }),
  navDrawer: { 'data-tour': 'nav-drawer' } as TourAnchorProps,
  ask: { 'data-tour': 'ask' } as TourAnchorProps,
  userMenu: { 'data-tour': 'user-menu' } as TourAnchorProps,
}

/** A control a tour must never click for real: destructive actions (RFC 0126 §7.3). */
export const tourNoClick = { 'data-tour-no-click': '' }

/** `tourNoClick` when the control is destructive, nothing otherwise. */
export function tourNoClickIf(destructive: boolean | undefined): { 'data-tour-no-click'?: string } {
  return destructive ? tourNoClick : {}
}
