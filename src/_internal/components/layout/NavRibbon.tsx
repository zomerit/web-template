import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn, kitMessages } from '@internal/lib'
import { Icon } from '../ui'
import type { AskEntry, NavItem } from './types'
import { AskRibbonButton } from './Ask'
import { NavLink, useLocation } from 'react-router-dom'
import { BAR_HEIGHT, partitionNav } from './lib'
import { useLayout } from './LayoutContext'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { NavOverflowContext, NavSlotPlacementContext } from './nav-slot-placement'
import { tourAnchor } from '../tour/anchors'
const s = {
  desktop: {
    root: {
      flat: 'hidden md:flex flex-col w-20 shrink-0 bg-muted border-e border-border dark:border-border-strong',
      // Liquid glass: the same translucent, blurred material and specular rim as the compact pill,
      // on the side rail. Opaque again when the user asks for less transparency.
      glass: cn(
        'hidden md:flex flex-col w-20 shrink-0 relative',
        'bg-white/20 dark:bg-white/[0.06] backdrop-blur-xl backdrop-saturate-[1.8]',
        'border-e border-black/[0.06] dark:border-white/[0.06]',
        "before:content-[''] before:absolute before:inset-y-0 before:end-0 before:w-px before:pointer-events-none",
        'before:bg-[linear-gradient(180deg,rgb(255_255_255/0.9),rgb(255_255_255/0.2)_40%,rgb(255_255_255/0.5))]',
        'dark:before:bg-[linear-gradient(180deg,rgb(255_255_255/0.4),rgb(255_255_255/0.05)_40%,rgb(255_255_255/0.25))]',
        '[@media(prefers-reduced-transparency:reduce)]:bg-muted [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'
      ),
    },
    nav: 'flex flex-col items-center gap-0.5 flex-1 pt-3 px-1',
    link: (active: boolean) =>
      cn(
        'flex flex-col items-center gap-1.5 w-full py-3 rounded-lg transition-colors duration-fast',
        'tap-target',
        active
          ? "relative text-foreground before:content-[''] before:absolute before:-start-1 before:top-0 before:bottom-0 before:w-0.5 before:bg-foreground before:rounded-e"
          : 'text-muted-foreground hover:text-foreground'
      ),
    // 80px rail (Material 3's width): a 13-letter label like "Organizations" (~68px at 10px)
    // overflowed the old 72px one. Centred so a label that wraps stays under its icon.
    // Rationale: RFC 0013 §4.1.
    label: 'text-[10px] font-medium leading-tight text-center',
    bottom: 'flex flex-col items-center gap-2 py-3 shrink-0',
  },

  mobile: {
    root: {
      flat: 'flex md:hidden fixed bottom-0 inset-x-0 z-drawer bg-surface border-t border-border',
      // Liquid glass: a floating, mostly clear pill over the content — the page scrolls
      // underneath and shows through the blur. It sits low, in the home-indicator band, the way
      // iOS floats its tab bar. The offset is `GLASS_BAR_OFFSET` (lib/read-bar-style.ts), written
      // out here because Tailwind only sees a literal class — keep the two in step. Opaque again
      // when the user asks for less transparency.
      //
      // Flat, no drop shadow-raised or inner glow: the edge is iOS 26's specular rim — a 1px gradient
      // stroke (::before, masked to its padding ring) that catches light at the top-left and
      // bottom-right and fades along the sides — over a hairline ring that keeps the pill's
      // outline on a white page, where a white rim alone disappears.
      //
      // The backdrop is clamped toward the theme so the ink reads over anything: contrast(0.5)
      // squeezes it to the middle grey band, then brightness lifts it (light) or sinks it (dark).
      // Without it, dark ink vanishes on a black page in light mode, and light ink on a white one
      // in dark mode. Brightness alone can't do it — it multiplies, so black stays black. Written
      // as one filter because Tailwind's backdrop utilities always run brightness before contrast
      // (via a variable so the -webkit- copy older iOS Safari needs stays in step).
      glass: cn(
        'flex md:hidden fixed inset-x-3 bottom-[max(1rem,calc(var(--safe-bottom)-0.5rem))] z-drawer rounded-full',
        'bg-white/25 dark:bg-black/20',
        '[--glass-filter:blur(12px)_contrast(0.5)_brightness(1.3)_saturate(1.8)]',
        'dark:[--glass-filter:blur(12px)_contrast(0.5)_brightness(0.6)_saturate(1.8)]',
        '[-webkit-backdrop-filter:var(--glass-filter)] [backdrop-filter:var(--glass-filter)]',
        'ring-1 ring-black/[0.06] dark:ring-white/[0.1]',
        "before:content-[''] before:absolute before:inset-0 before:rounded-[inherit] before:p-px before:pointer-events-none",
        'before:[mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]',
        'before:bg-[linear-gradient(135deg,rgb(255_255_255/0.9),rgb(255_255_255/0.25)_30%,rgb(255_255_255/0.1)_60%,rgb(255_255_255/0.6))]',
        'dark:before:bg-[linear-gradient(135deg,rgb(255_255_255/0.45),rgb(255_255_255/0.1)_30%,rgb(255_255_255/0.04)_60%,rgb(255_255_255/0.3))]',
        '[@media(prefers-reduced-transparency:reduce)]:bg-surface [@media(prefers-reduced-transparency:reduce)]:[--glass-filter:none]'
      ),
    },
    inner: {
      // Border-box: the home-indicator inset is added on top of the 4rem row, not carved out of it.
      flat: 'flex items-center h-[calc(4rem+var(--safe-bottom))] w-full px-1 pb-[var(--safe-bottom)]',
      // The pill positions itself against the home indicator — no inset inside it. The pill's own
      // rim is thin (py-1); the room around the icon + label belongs to the selected item's lens
      // (h-14 inside the 4rem row), so selection reads as a padded plate, not a tight ring.
      // Sized after WhatsApp's iOS tab bar: a slim pill with 24px glyphs and 10px labels.
      glass: 'relative flex items-center h-16 w-full px-1.5 py-1',
    },
    // Glass only: one lens behind the active item that slides between items on navigation,
    // instead of each item painting its own highlight. Sits under the (positioned) links.
    // Grey, not white: the pill floats over whatever the page happens to be, and on a white
    // page a white lens is invisible — the selected item then reads as unselected. A neutral
    // darkening works on both, the way iOS tints its own selected tab plate.
    indicator: (visible: boolean, animate: boolean) =>
      cn(
        'absolute start-0 top-1 h-14 rounded-full pointer-events-none bg-black/[0.09] dark:bg-white/15',
        animate &&
          'transition-[transform,width,opacity] duration-[400ms] ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none',
        visible ? 'opacity-100' : 'opacity-0'
      ),
    // Press feedback is `tap-target` + a scale on :active — a bar item is the most-tapped
    // control in the app, and on iOS a tap that paints nothing reads as a tap that missed.
    link: (active: boolean, glass: boolean) =>
      cn(
        'flex flex-col items-center justify-center flex-1 h-full rounded-lg',
        'tap-target transition-[color,transform] duration-fast active:scale-[0.92]',
        // Glass: the lens behind the active item is the whole selection signal, so every item
        // takes the same ink — dimming the rest would read as two competing highlights.
        glass
          ? 'text-foreground relative h-14 gap-0.5 rounded-full'
          : active
            ? 'gap-1 text-foreground'
            : 'gap-1 text-subtle-foreground hover:text-foreground'
      ),
    label: (glass: boolean) => cn('font-medium leading-none', glass ? 'text-[10px]' : 'text-[11px] md:text-[10px]'),
    // Same cell as a link, so the account item spaces evenly with the nav items beside it. Glass
    // sizes UserMenu's avatar (44px) a touch larger than the 24px glyph of its neighbours, so the account icon reads clearly.
    user: (glass: boolean) =>
      cn(
        'flex items-stretch justify-center flex-1 min-w-0 h-full',
        glass && '[&_[data-part=bar-trigger]>:first-child]:size-11'
      ),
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
  /** Desktop only: drawn above the nav links. Phones get the floating button from `Layout`. */
  ask?: AskEntry
  /** @deprecated Use `ask`. */
  askSlot?: ReactNode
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

export function NavRibbon({ navItems, userSlot, ask, askSlot }: NavRibbonProps) {
  const { navBarStyle: barStyle, hasNavDrawer, setNavDrawerOpen, sidebarCompact } = useLayout()
  // `sidebarCompact` has to come from the context: the capability hook defaults it to `drawer`
  // for callers that have no business knowing, and this one does.
  const { primaryNavCount, navLeadingDrawer, sidebarMode } = useLayoutCapabilities({ sidebarCompact })
  const { pathname } = useLocation()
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

  /**
   * Tapping the tab you are already on brings its list back — the same thing a native tab bar
   * does when you tap the selected tab. Only in `screen` mode: there the pick that took the
   * user to an item also took the list off the screen, and the tab is the obvious way back to
   * it. A drawer is dismissed by tapping outside and reopened by the hamburger it left in
   * place, so it needs no second door.
   *
   * Only for a pick that stayed on this path. A tab re-tapped from a *child* route
   * (/tasks → /tasks/42) navigates as usual, and the list comes back with the arrival: the
   * pick only suppressed the auto-open for the path it led to. Letting the navigation run
   * *and* opening by hand would fight — the link goes to the bare path, and dropping the
   * screen's `#sidebar` off the URL is exactly how the shell recognises a Back press.
   */
  const revealSidebarOnReTap = (e: MouseEvent, href: string) => {
    if (sidebarMode !== 'screen' || !navLeadingDrawer || !hasNavDrawer) return
    if (pathname !== href) return
    e.preventDefault()
    setNavDrawerOpen(true)
  }

  return (
    <>
      {/* Desktop: vertical left strip */}
      <aside className={s.desktop.root[barStyle]} data-component="NavRibbon">
        <nav className={s.desktop.nav} aria-label={kitMessages().layout.primaryNavigation}>
          {ask && <AskRibbonButton ask={ask} />}
          {navItems.map(({ icon, label, href }) => (
            <NavLink
              key={href}
              to={href}
              end
              {...tourAnchor.nav(href)}
              className={({ isActive }) => s.desktop.link(isActive)}
            >
              {({ isActive }) => (
                <>
                  <Icon icon={icon} size="xl" filled={isActive} />
                  <span className={s.desktop.label}>{label}</span>
                </>
              )}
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
        aria-label={kitMessages().layout.primaryNavigationCompact}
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
            <NavLink
              key={href}
              to={href}
              end
              {...tourAnchor.nav(href)}
              onClick={(e) => revealSidebarOnReTap(e, href)}
              className={({ isActive }) => s.mobile.link(isActive, glass)}
            >
              {({ isActive }) => (
                <>
                  <Icon icon={icon} size={glass ? 'lg' : 'xl'} filled={isActive} />
                  <span className={s.mobile.label(glass)}>{label}</span>
                </>
              )}
            </NavLink>
          ))}
          {userSlot && (
            <div className={s.mobile.user(glass)} data-part="user">
              <NavSlotPlacementContext value="bottom-bar">
                <NavOverflowContext value={overflow}>{renderUser(overflow)}</NavOverflowContext>
              </NavSlotPlacementContext>
            </div>
          )}
        </div>
      </nav>
    </>
  )
}
