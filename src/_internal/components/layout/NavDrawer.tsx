import { Drawer } from 'vaul'
import { NavLink } from 'react-router-dom'
import { Icon, Text } from '../ui'
import { cn, kitMessages, useDirection } from '@internal/lib'
import { groupNavItems } from './lib'
import type { NavItem } from './types'
import type { ReactNode } from 'react'
import { tourAnchor } from '../tour/anchors'

const s = {
  content:
    'fixed inset-y-0 start-0 z-modal flex w-80 max-w-[85vw] flex-col bg-surface border-e border-border outline-none pt-[var(--safe-top)] pb-[var(--safe-bottom)]',
  link: (active: boolean) =>
    cn(
      'flex items-center gap-3 px-4 py-3 rounded-lg tap-target',
      'transition-[background-color,transform] duration-fast active:scale-[0.97] active:bg-border',
      active ? 'bg-muted text-foreground' : 'text-foreground hover:bg-muted'
    ),
  groupLabel: 'px-4 pt-4 pb-1 uppercase tracking-widest text-muted-foreground select-none',
  // A long nav list runs past a phone screen, so it scrolls on its own. Beside contextual
  // sidebar content it takes at most half the drawer, as NavSidebar's nav does.
  nav: (withSidebar: boolean) =>
    cn(
      'flex flex-col gap-0.5 p-2 min-h-0 overflow-y-auto overscroll-contain',
      withSidebar ? 'shrink-0 max-h-[50%]' : 'flex-1'
    ),
}

export function NavDrawer({
  items,
  sidebarContent,
  open,
  onOpenChange,
}: {
  items: NavItem[]
  sidebarContent?: ReactNode
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  // The drawer comes in from the start side: the right in a right-to-left language.
  const rtl = useDirection() === 'rtl'
  return (
    <Drawer.Root direction={rtl ? 'right' : 'left'} open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-drawer bg-overlay" />
        <Drawer.Content
          className={s.content}
          aria-label={kitMessages().layout.navigation}
          data-component="NavDrawer"
          // vaul keeps focus on the opener by default, which then sits inside the aria-hidden app
          // root. Focus the sheet itself (not its first control, which would pop the keyboard).
          onOpenAutoFocus={(e) => (e.currentTarget as HTMLElement).focus({ preventScroll: true })}
        >
          {/* Nav list: only for sidebar-mode apps where the bottom bar is absent */}
          {items.length > 0 && (
            <nav className={s.nav(!!sidebarContent)} aria-label={kitMessages().layout.navigation}>
              {groupNavItems(items).map((group) => (
                <div key={group.label ?? 'main'} className="flex flex-col gap-0.5">
                  {group.label && (
                    <Text as="div" role="caption" weight="semibold" className={s.groupLabel}>
                      {group.label}
                    </Text>
                  )}
                  {group.items.map(({ icon, label, href }) => (
                    <NavLink
                      key={href}
                      to={href}
                      end
                      {...tourAnchor.nav(href)}
                      className={({ isActive }) => s.link(isActive)}
                      onClick={() => onOpenChange(false)}
                    >
                      {({ isActive }) => (
                        <>
                          <Icon icon={icon} size="md" filled={isActive} />
                          <Text role="label">{label}</Text>
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              ))}
            </nav>
          )}
          {/* Contextual sidebar content (e.g. file tree, task list) */}
          {sidebarContent && (
            <div className={`min-h-0 flex-1 overflow-hidden ${items.length > 0 ? 'border-t border-border' : ''}`}>
              {sidebarContent}
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
