import { cn, kitMessages } from '@internal/lib'
import { DockToRight } from '@internal/ui/icons'
import { type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { ScrollArea } from '../ui/ScrollArea'
import { Tooltip, TooltipProvider } from '../ui/Tooltip'
import { useLayout } from './LayoutContext'
import { navPanelItemClass, navPanelItemIconSize, navPanelItemLabelClass } from './nav-panel-item'
import { AskPanelRow } from './Ask'
import type { AskEntry, NavItem } from './types'
import { tourAnchor } from '../tour/anchors'

const EXPANDED_WIDTH = 220
const COLLAPSED_WIDTH = 56

const s = {
  root: cn('hidden md:flex flex-col shrink-0 h-full overflow-hidden', 'bg-surface border-e border-border'),
  header: (collapsed: boolean) =>
    cn(
      'flex items-center shrink-0 gap-1 min-h-14 py-2',
      collapsed ? 'justify-center px-2' : 'justify-between ps-4 pe-2'
    ),
  brand: 'flex-1 min-w-0 overflow-hidden',
  toggle:
    'hit-area shrink-0 flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer text-subtle-foreground hover:bg-muted hover:text-foreground transition-colors duration-fast',
  nav: {
    root: (collapsed: boolean) => cn('flex flex-col gap-0.5 px-2 py-1', collapsed && 'items-center'),
    group: (collapsed: boolean) => cn('flex flex-col gap-0.5', collapsed && 'w-full items-center'),
    groupLabel:
      'px-2 pt-4 pb-1 text-xs font-semibold uppercase tracking-widest text-subtle-foreground select-none truncate',
    // Collapsed has no room for the group name, so the grouping shows as a rule instead of a
    // gap the eye has to guess at (the name survives on the group's aria-label).
    groupRule: 'w-6 my-2 border-t border-border',
  },
  // App-owned area for custom items. Collapsed hides it: what an app puts here is by
  // definition unknown to the kit, so there is no icon-only form to fall back to.
  custom: 'shrink-0 px-2 py-1',
  bottom: (collapsed: boolean) =>
    cn('shrink-0 flex flex-col gap-0.5 px-2 py-2 border-t border-border', collapsed && 'items-center'),
  tooltip: 'bg-tooltip',
  tooltipAnchor: 'flex',
}

function NavLinkItem({ icon, label, href, collapsed }: NavItem & { collapsed: boolean }) {
  const link = (
    <NavLink
      to={href}
      end
      {...tourAnchor.nav(href)}
      // Collapsed hides the label, so the icon alone would leave the link unnamed.
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) => navPanelItemClass({ active: isActive, collapsed })}
    >
      {({ isActive }) => (
        <>
          <Icon icon={icon} size={navPanelItemIconSize} filled={isActive} className="shrink-0" />
          {!collapsed && <span className={navPanelItemLabelClass}>{label}</span>}
        </>
      )}
    </NavLink>
  )

  if (!collapsed) return link

  // The tooltip wraps a plain element rather than the NavLink itself: Radix's `asChild` slot
  // merges `className` by string concatenation, which turns NavLink's active-aware className
  // *function* into literal class text — the collapsed rail rendered unstyled because of it.
  return (
    <Tooltip content={label} side="right" sideOffset={8} contentClassName={s.tooltip}>
      <span className={s.tooltipAnchor}>{link}</span>
    </Tooltip>
  )
}

type NavSection = { label: string | null; items: NavItem[] }

function groupNavItems(items: NavItem[]): NavSection[] {
  const sections: NavSection[] = []
  const groupIndex = new Map<string, NavSection>()

  for (const item of items) {
    if (!item.group) {
      let top = sections.find((s) => s.label === null)
      if (!top) {
        top = { label: null, items: [] }
        sections.push(top)
      }
      top.items.push(item)
    } else {
      let section = groupIndex.get(item.group)
      if (!section) {
        section = { label: item.group, items: [] }
        groupIndex.set(item.group, section)
        sections.push(section)
      }
      section.items.push(item)
    }
  }

  return sections
}

interface NavPanelProps {
  navItems?: NavItem[]
  /** Account/user row(s), pinned to the foot of the panel. Stays visible while collapsed. */
  userSlot?: ReactNode
  /** App-owned custom items above the account row. Hidden while collapsed. */
  bottomSlot?: ReactNode
  /** Logo / product name at the head of the panel. Hidden while collapsed. */
  brandSlot?: ReactNode
  /** The app's Ask entry, drawn as the first row. */
  ask?: AskEntry
}

export function NavPanel({ navItems, userSlot, bottomSlot, brandSlot, ask }: NavPanelProps) {
  const { isNavPanelCollapsed: collapsed, toggleNavPanel } = useLayout()

  const sections = navItems && navItems.length > 0 ? groupNavItems(navItems) : []

  const toggle = (
    <Button
      unstyled
      onClick={toggleNavPanel}
      aria-label={collapsed ? kitMessages().layout.expandNavigation : kitMessages().layout.collapseNavigation}
      className={s.toggle}
    >
      <Icon icon={DockToRight} size="md" />
    </Button>
  )

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={s.root}
        style={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH, transition: 'width 200ms ease' }}
        data-component="NavPanel"
      >
        {/* The collapse control rides with the brand — the head of the panel is where the panel
            itself is operated from, and collapsed it is the one thing that must stay reachable. */}
        <div className={s.header(collapsed)} data-part="header">
          {brandSlot && !collapsed && <div className={s.brand}>{brandSlot}</div>}
          {collapsed ? (
            <Tooltip content="Expand navigation" side="right" sideOffset={8} contentClassName={s.tooltip}>
              {toggle}
            </Tooltip>
          ) : (
            toggle
          )}
        </div>

        {ask && (
          <div className={s.nav.root(collapsed)} data-part="ask">
            <AskPanelRow ask={ask} collapsed={collapsed} />
          </div>
        )}

        {sections.length > 0 && (
          <ScrollArea className="flex-1 overflow-hidden">
            <nav className={s.nav.root(collapsed)} aria-label={kitMessages().layout.primaryNavigation}>
              {sections.map((section, index) => (
                <div
                  key={section.label ?? '__top__'}
                  className={s.nav.group(collapsed)}
                  role={section.label ? 'group' : undefined}
                  aria-label={section.label ?? undefined}
                >
                  {section.label &&
                    (collapsed ? (
                      index > 0 && <div className={s.nav.groupRule} />
                    ) : (
                      <div className={s.nav.groupLabel}>{section.label}</div>
                    ))}
                  {section.items.map((item) => (
                    <NavLinkItem key={item.href} {...item} collapsed={collapsed} />
                  ))}
                </div>
              ))}
            </nav>
          </ScrollArea>
        )}

        {bottomSlot && !collapsed && (
          <div className={s.custom} data-part="custom">
            {bottomSlot}
          </div>
        )}

        {userSlot && (
          <div className={s.bottom(collapsed)} data-part="bottom">
            {userSlot}
          </div>
        )}
      </aside>
    </TooltipProvider>
  )
}
