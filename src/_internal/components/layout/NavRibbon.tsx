import { type ReactNode, useEffect, useState } from 'react'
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
    root: {
      flat: 'flex md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border',
      // Floating translucent pill over the content (iOS-style material): the page scrolls
      // underneath and shows through the blur. Opaque again when the user asks for less
      // transparency.
      glass: cn(
        'flex md:hidden fixed inset-x-3 bottom-[calc(0.5rem+var(--safe-bottom))] z-40 rounded-full',
        'bg-surface/70 backdrop-blur-xl backdrop-saturate-150',
        'border border-white/50 dark:border-white/10',
        'shadow-[0_8px_32px_-8px_rgb(0_0_0/0.25),inset_0_1px_0_0_rgb(255_255_255/0.45)] dark:shadow-[0_8px_32px_-8px_rgb(0_0_0/0.6),inset_0_1px_0_0_rgb(255_255_255/0.08)]',
        '[@media(prefers-reduced-transparency:reduce)]:bg-surface [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
      ),
    },
    inner: {
      // Border-box: the home-indicator inset is added on top of the 4rem row, not carved out of it.
      flat: 'flex items-center h-[calc(4rem+var(--safe-bottom))] w-full px-1 pb-[var(--safe-bottom)]',
      // The pill already floats above the home indicator — no inset inside it.
      glass: 'flex items-center h-16 w-full px-1.5',
    },
    link: (active: boolean, glass: boolean) =>
      cn(
        'flex flex-col items-center justify-center gap-1 flex-1 h-full rounded-lg transition-colors duration-150',
        active ? 'text-primary' : 'text-subtle-foreground hover:text-foreground',
        glass && 'h-13 rounded-full',
        glass && active && 'bg-foreground/[0.07] dark:bg-foreground/10'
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

/** Compact-bar look — a theme choice, read from the `--nav-ribbon-style` token. */
type BarStyle = 'flat' | 'glass'

/** Height the glass pill takes from the content: the 4rem bar plus its 0.5rem float gap. */
const BAR_HEIGHT: Record<BarStyle, string> = { flat: '4rem', glass: '4.5rem' }

/**
 * The token is a theme value like any colour (`:root { --nav-ribbon-style: glass; }` at
 * project level), but the two looks differ in layout, not just paint — so it is read once
 * and turned into a variant instead of being consumed by a `var()`.
 */
function readBarStyle(): BarStyle {
  if (typeof window === 'undefined') return 'flat'
  const value = getComputedStyle(document.documentElement).getPropertyValue('--nav-ribbon-style').trim()
  return value === 'glass' ? 'glass' : 'flat'
}

export function NavRibbon({ navItems, userSlot, askSlot }: NavRibbonProps) {
  const { primaryNavCount } = useLayoutCapabilities()
  const [barStyle] = useState(readBarStyle)
  const glass = barStyle === 'glass'

  const renderUser = (overflowItems: NavItem[]) =>
    typeof userSlot === 'function' ? userSlot({ overflowItems }) : userSlot

  // Publish the compact bar's height so content (Main) can clear it (RFC 0030 §5).
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const apply = () => {
      document.documentElement.style.setProperty('--bottom-nav-height', mq.matches ? BAR_HEIGHT[barStyle] : '0px')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => {
      mq.removeEventListener('change', apply)
      document.documentElement.style.setProperty('--bottom-nav-height', '0px')
    }
  }, [barStyle])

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
      <nav
        className={s.mobile.root[barStyle]}
        aria-label="Primary (compact)"
        data-component="NavRibbon"
        data-part="bottom-bar"
        data-variant={barStyle}
      >
        <div className={s.mobile.inner[barStyle]}>
          {bar.map(({ icon, label, href }) => (
            <NavLink key={href} to={href} end className={({ isActive }) => s.mobile.link(isActive, glass)}>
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
