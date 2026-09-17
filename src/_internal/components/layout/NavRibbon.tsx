import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@internal/lib'
import { Icon } from '../ui'
import type { NavItem } from './types'
import { NavLink, useLocation } from 'react-router-dom'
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
          ? "relative text-foreground before:content-[''] before:absolute before:-left-1 before:top-0 before:bottom-0 before:w-0.5 before:bg-foreground before:rounded-r"
          : 'text-muted-foreground hover:text-foreground'
      ),
    label: 'text-[10px] font-medium leading-none',
    bottom: 'flex flex-col items-center gap-2 py-3 shrink-0',
  },

  mobile: {
    root: {
      flat: 'flex md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border',
      // Liquid glass: a floating, mostly clear pill over the content — the page scrolls
      // underneath and shows through the blur, lit by an inner top highlight. It sits low,
      // over the home indicator (safe area minus 1rem, never under 0.5rem), the way iOS
      // floats its tab bar. Opaque again when the user asks for less transparency.
      glass: cn(
        'flex md:hidden fixed inset-x-3 bottom-[max(0.5rem,calc(var(--safe-bottom)-1rem))] z-40 rounded-full',
        'bg-white/15 dark:bg-white/[0.06] backdrop-blur-md backdrop-saturate-[1.8]',
        'border border-white/40 dark:border-white/15',
        'shadow-[0_8px_32px_0_rgb(0_0_0/0.2),inset_0_2px_6px_0_rgb(255_255_255/0.5),inset_0_-2px_6px_0_rgb(255_255_255/0.1)]',
        'dark:shadow-[0_8px_32px_0_rgb(0_0_0/0.5),inset_0_2px_6px_0_rgb(255_255_255/0.15),inset_0_-2px_6px_0_rgb(255_255_255/0.05)]',
        '[@media(prefers-reduced-transparency:reduce)]:bg-surface [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
      ),
    },
    inner: {
      // Border-box: the home-indicator inset is added on top of the 4rem row, not carved out of it.
      flat: 'flex items-center h-[calc(4rem+var(--safe-bottom))] w-full px-1 pb-[var(--safe-bottom)]',
      // The pill positions itself against the home indicator — no inset inside it.
      glass: 'relative flex items-center h-16 w-full px-1.5',
    },
    // Glass only: one lens behind the active item that slides between items on navigation,
    // instead of each item painting its own highlight. Sits under the (positioned) links.
    indicator: (visible: boolean, animate: boolean) =>
      cn(
        'absolute left-0 top-1.5 h-13 rounded-full pointer-events-none bg-white/35 dark:bg-white/10',
        'shadow-[inset_0_1px_2px_0_rgb(255_255_255/0.4)] dark:shadow-[inset_0_1px_2px_0_rgb(255_255_255/0.1)]',
        animate &&
          'transition-[transform,width,opacity] duration-[400ms] ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none',
        visible ? 'opacity-100' : 'opacity-0'
      ),
    link: (active: boolean, glass: boolean) =>
      cn(
        'flex flex-col items-center justify-center gap-1 flex-1 h-full rounded-lg transition-colors duration-150',
        active ? 'text-foreground' : 'text-subtle-foreground hover:text-foreground',
        glass && 'relative h-13 rounded-full'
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

/**
 * What the bar takes from the content, on top of the safe area (--content-bottom-inset adds
 * it back). The glass pill sits `max(0.5rem, safe - 1rem)` up, so it takes its 4rem plus that
 * gap, less the safe area it overlaps.
 */
const BAR_HEIGHT: Record<BarStyle, string> = {
  flat: '4rem',
  glass: 'calc(4rem + max(0.5rem, var(--safe-bottom) - 1rem) - var(--safe-bottom))',
}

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

type Indicator = { x: number; width: number; visible: boolean; animate: boolean }

/**
 * Tracks the active link (`aria-current="page"`) inside `container`, so the glass lens can
 * slide to it. Route changes between bar items animate; the first placement, resizes and
 * reappearing jump. Hidden when the
 * active route lives in the overflow menu rather than on the bar.
 */
function useSlidingIndicator(enabled: boolean) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const [indicator, setIndicator] = useState<Indicator>({ x: 0, width: 0, visible: false, animate: false })
  const placedRef = useRef(false)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!enabled || !container) return
    const measure = (animate: boolean) => {
      const active = container.querySelector<HTMLElement>(':scope > a[aria-current="page"]')
      if (!active) return setIndicator((prev) => ({ ...prev, visible: false, animate }))
      // Coming out of hidden, jump to the item and only fade in — never slide in from a stale spot.
      setIndicator((prev) => ({
        x: active.offsetLeft,
        width: active.offsetWidth,
        visible: true,
        animate: animate && prev.visible,
      }))
    }
    measure(placedRef.current)
    placedRef.current = true
    const ro = new ResizeObserver(() => measure(false))
    ro.observe(container)
    return () => ro.disconnect()
  }, [enabled, pathname])

  return { containerRef, indicator }
}

export function NavRibbon({ navItems, userSlot, askSlot }: NavRibbonProps) {
  const { primaryNavCount } = useLayoutCapabilities()
  const [barStyle] = useState(readBarStyle)
  const glass = barStyle === 'glass'
  const { containerRef, indicator } = useSlidingIndicator(glass)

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
        <div ref={containerRef} className={s.mobile.inner[barStyle]}>
          {glass && (
            <div
              aria-hidden
              data-part="indicator"
              className={s.mobile.indicator(indicator.visible, indicator.animate)}
              style={{ width: indicator.width, transform: `translateX(${indicator.x}px)` }}
            />
          )}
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
