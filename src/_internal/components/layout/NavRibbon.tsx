import { type ReactNode, useEffect } from 'react'
import { cn } from '@internal/lib'
import { Icon } from '../ui'
import type { NavItem } from './types'
import { NavLink } from 'react-router-dom'
import { partitionNav } from './lib'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { NavSlotPlacementContext } from './nav-slot-placement'
const s = {
  desktop: {
    root: 'hidden md:flex flex-col w-18 shrink-0 bg-muted border-r border-border dark:border-border-strong',
    nav: 'flex flex-col items-center gap-0.5 flex-1 pt-3 px-1',
    link: (active: boolean) =>
      cn(
        'flex flex-col items-center gap-1.5 w-full py-3 rounded-lg transition-colors duration-150',
        active
          ? "relative text-primary before:content-[''] before:absolute before:-left-1 before:top-0 before:bottom-0 before:w-0.5 before:bg-primary before:rounded-r"
          : 'text-muted-foreground hover:text-foreground'
      ),
    label: 'text-[10px] font-medium leading-none',
    bottom: 'flex flex-col items-center gap-2 py-3 shrink-0',
  },

  mobile: {
    root: 'flex md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border',
    // Border-box: the home-indicator inset is added on top of the 4rem row, not carved out of it.
    inner: 'flex items-center h-[calc(4rem+var(--safe-bottom))] w-full px-1 pb-[var(--safe-bottom)]',
    link: (active: boolean) =>
      cn(
        'flex flex-col items-center justify-center gap-1 flex-1 h-full rounded-lg transition-colors duration-150',
        active ? 'text-primary' : 'text-subtle-foreground hover:text-foreground'
      ),
    label: 'text-[10px] font-medium leading-none',
    // Same cell as a link, so the account item spaces evenly with the nav items beside it.
    user: 'flex items-stretch justify-center flex-1 min-w-0 h-full',
  },
}

interface NavRibbonProps {
  navItems: NavItem[]
  /**
   * Account/user menu. At compact width it receives the overflow nav items so the
   * app can splice them into its dropdown (RFC 0030 §4.1); at regular width the
   * overflow list is empty.
   */
  userSlot?: ReactNode | ((ctx: { overflowItems: NavItem[] }) => ReactNode)
  askSlot?: ReactNode
}

export function NavRibbon({ navItems, userSlot, askSlot }: NavRibbonProps) {
  const { primaryNavCount } = useLayoutCapabilities()

  const renderUser = (overflowItems: NavItem[]) =>
    typeof userSlot === 'function' ? userSlot({ overflowItems }) : userSlot

  // Publish the compact bar's height so content (Main) can clear it (RFC 0030 §5).
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const apply = () => {
      document.documentElement.style.setProperty('--bottom-nav-height', mq.matches ? '4rem' : '0px')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => {
      mq.removeEventListener('change', apply)
      document.documentElement.style.setProperty('--bottom-nav-height', '0px')
    }
  }, [])

  const { bar, overflow } = partitionNav(navItems, primaryNavCount)

  return (
    <>
      {/* Desktop: vertical left strip */}
      <aside className={s.desktop.root} data-component="NavRibbon">
        <nav className={s.desktop.nav} aria-label="Primary">
          {navItems.map(({ icon, label, href }) => (
            <NavLink key={href} to={href} end className={({ isActive }) => s.desktop.link(isActive)}>
              <Icon icon={icon} size="xl" />
              <span className={s.desktop.label}>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={s.desktop.bottom} data-part="bottom">
          {askSlot}
          {renderUser([])}
        </div>
      </aside>

      {/* Mobile: fixed bottom bar (primary items + trailing account/overflow menu) */}
      <nav className={s.mobile.root} aria-label="Primary (compact)" data-component="NavRibbon" data-part="bottom-bar">
        <div className={s.mobile.inner}>
          {bar.map(({ icon, label, href }) => (
            <NavLink key={href} to={href} end className={({ isActive }) => s.mobile.link(isActive)}>
              <Icon icon={icon} size="xl" />
              <span className={s.mobile.label}>{label}</span>
            </NavLink>
          ))}
          {userSlot && (
            <div className={s.mobile.user} data-part="user">
              <NavSlotPlacementContext value="bottom-bar">{renderUser(overflow)}</NavSlotPlacementContext>
            </div>
          )}
        </div>
      </nav>
    </>
  )
}
