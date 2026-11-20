import { cn, useLayoutClass, kitMessages } from '@internal/lib'
import { ArrowBackIosNew } from '@internal/ui/icons'
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { IconButton } from '../ui/IconButton'
import { headerBackClass } from './header-icon'
import { useLayout } from './LayoutContext'
import { navPanelItemClass, navPanelItemIconSize, navPanelItemLabelClass } from './nav-panel-item'
import type { AskEntry } from './types'
import { useLayoutCapabilities } from './use-layout-capabilities'
import { tourAnchor } from '../tour/anchors'

/** The on-screen keyboard is taken to be up when it eats more than this of the layout viewport. */
const KEYBOARD_THRESHOLD_PX = 150
/** The history entry the phone sheet pushes, so the browser's Back closes it. */
const HISTORY_KEY = '__askLayer'

const s = {
  // Same cell as a NavRibbon link, so Ask reads as the first nav item rather than a toolbar button.
  ribbon: (open: boolean) =>
    cn(
      'flex flex-col items-center gap-1.5 w-full py-3 rounded-lg transition-colors duration-fast tap-target cursor-pointer',
      open ? 'text-foreground bg-border/60' : 'text-muted-foreground hover:text-foreground'
    ),
  ribbonLabel: 'text-[10px] font-medium leading-none',
  // Clears the bottom nav bar and a page's bottom action bar, whichever are showing.
  floating: cn(
    'md:hidden fixed z-drawer size-14 shadow-overlay',
    'end-[max(16px,env(safe-area-inset-right))]',
    'bottom-[calc(var(--bottom-nav-height,0px)+var(--bottom-action-bar-height,0px)+16px+env(safe-area-inset-bottom))]'
  ),
  // Above the Aside (z-drawer) so it can sit over an open detail panel; below dialogs and toasts (z-modal, z-toast).
  desktop: cn(
    'fixed end-0 bottom-0 top-[var(--safe-top)] z-ask w-[420px] max-w-[90vw]',
    'flex flex-col bg-surface border-s border-border shadow-modal outline-none'
  ),
  // A page of its own over the nav bar, like the Aside's compact presentation.
  sheet: cn(
    'fixed inset-0 z-modal flex flex-col bg-surface outline-none',
    'pt-[var(--safe-top)] pb-[var(--safe-bottom)]',
    'motion-safe:animate-in motion-safe:slide-in-from-bottom motion-safe:duration-base'
  ),
  sheetHeader: 'flex items-center gap-2 h-12 px-2 shrink-0 border-b border-border',
  sheetTitle: 'text-[15px] font-semibold truncate',
  body: 'flex-1 min-h-0 flex flex-col',
}

/** Desktop rail (NavRibbon): the first item, above the nav links. */
export function AskRibbonButton({ ask }: { ask: AskEntry }) {
  return (
    <Button
      unstyled
      className={s.ribbon(ask.open)}
      aria-expanded={ask.open}
      onClick={() => ask.onOpenChange(!ask.open)}
      {...tourAnchor.ask}
      data-part="ask"
    >
      <Icon icon={ask.icon} size="xl" filled={ask.open} />
      <span className={s.ribbonLabel}>{ask.label}</span>
    </Button>
  )
}

/** Sidebar nav mode (NavPanel): the first row. */
export function AskPanelRow({ ask, collapsed }: { ask: AskEntry; collapsed: boolean }) {
  return (
    <Button
      unstyled
      className={navPanelItemClass({ active: ask.open, collapsed })}
      aria-expanded={ask.open}
      aria-label={collapsed ? ask.label : undefined}
      onClick={() => ask.onOpenChange(!ask.open)}
      {...tourAnchor.ask}
      data-part="ask"
    >
      <Icon icon={ask.icon} size={navPanelItemIconSize} filled={ask.open} className="shrink-0" />
      {!collapsed && <span className={navPanelItemLabelClass}>{ask.label}</span>}
    </Button>
  )
}

/** True while the visual viewport is much shorter than the layout viewport — the keyboard is up. */
function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => setUp(window.innerHeight - vv.height > KEYBOARD_THRESHOLD_PX)
    onResize()
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [])
  return up
}

/** Phones: a round floating button at the bottom right, hidden whenever it would be in the way. */
export function AskFloatingButton({ ask }: { ask: AskEntry }) {
  const { isAsideOpen } = useLayout()
  const { asideMode } = useLayoutCapabilities()
  const keyboardUp = useKeyboardUp()
  if (ask.open || (isAsideOpen && asideMode === 'page') || keyboardUp) return null
  return (
    <IconButton
      icon={ask.icon}
      iconSize="lg"
      variant="solid"
      className={s.floating}
      aria-label={ask.label}
      aria-expanded={false}
      onClick={() => ask.onOpenChange(true)}
      {...tourAnchor.ask}
      data-component="AskButton"
    />
  )
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

/**
 * The Ask layer. Desktop: a non-modal panel on the right edge — the page stays usable, Escape
 * closes it while focus is inside. Phone: a full-screen sheet with a back button, and a history
 * entry so the browser's Back closes it. The content (and its own header) belong to the app.
 */
export function AskLayer({ ask, children }: { ask: AskEntry; children: ReactNode }) {
  const { widthClass } = useLayoutClass()
  const phone = widthClass === 'compact'
  const ref = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const { open, onOpenChange } = ask
  const closeFromBack = useEffectEvent(() => onOpenChange(false))

  // Focus moves in on open and back to where it came from (the Ask button) on close.
  useEffect(() => {
    if (!open) return
    returnFocus.current = document.activeElement as HTMLElement | null
    const el = ref.current
    // On a phone, focus the sheet itself: focusing its input would pop the keyboard.
    const first = phone ? null : el?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? el)?.focus({ preventScroll: true })
    return () => {
      const back = returnFocus.current
      if (back && document.contains(back)) back.focus({ preventScroll: true })
    }
  }, [open, phone])

  // Phone: Back closes the sheet. Closing it any other way pops the entry it pushed, unless the
  // app navigated meanwhile (a result link), which already left that entry behind.
  useEffect(() => {
    if (!open || !phone) return
    window.history.pushState({ ...(window.history.state ?? {}), [HISTORY_KEY]: true }, '')
    let poppedByBack = false
    const onPop = () => {
      poppedByBack = true
      closeFromBack()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (!poppedByBack && window.history.state?.[HISTORY_KEY]) window.history.back()
    }
  }, [open, phone])

  if (!open) return null

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.stopPropagation()
      onOpenChange(false)
    }
  }

  if (phone) {
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={ask.label}
        className={s.sheet}
        onKeyDown={onKeyDown}
        data-component="AskLayer"
        data-part="sheet"
      >
        <div className={s.sheetHeader} data-part="header">
          <IconButton
            icon={ArrowBackIosNew}
            iconSize="md"
            className={headerBackClass}
            aria-label={kitMessages().common.back}
            onClick={() => onOpenChange(false)}
          />
          <span className={s.sheetTitle}>{ask.label}</span>
        </div>
        <div className={s.body} data-part="content">
          {children}
        </div>
      </div>
    )
  }

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={ask.label}
      className={s.desktop}
      onKeyDown={onKeyDown}
      data-component="AskLayer"
    >
      <div className={s.body} data-part="content">
        {children}
      </div>
    </section>
  )
}
