import { cn, kitMessages } from '@internal/lib'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { ScrollArea } from '../ui/ScrollArea'
import { TooltipProvider } from '../ui/Tooltip'
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH, SIDEBAR_SNAP_THRESHOLD, useLayout } from './LayoutContext'
import { groupNavItems } from './lib'
import type { NavItem, SidebarTab } from './types'
import { tourAnchor } from '../tour/anchors'

const s = {
  // Desktop: a sunken column beside Main, so the two read as different planes. As a phone
  // presentation (a drawer, or the whole screen) the sidebar *is* the page — and a page is the
  // plain surface. A grey plate filling a phone screen just reads as the app failing to paint.
  root: (fluid: boolean) =>
    cn('relative flex flex-col h-full overflow-hidden', fluid ? 'bg-surface' : 'bg-surface-sunken dark:bg-surface'),
  // `touch-none`: a finger or a pen drags the edge too, instead of the browser taking the touch as a scroll.
  handle: 'absolute end-0 top-0 bottom-0 w-3 -me-1.5 cursor-col-resize z-raised flex items-stretch group touch-none',
  handleLine:
    'w-px my-0 mx-auto bg-transparent group-hover:bg-primary/40 group-active:bg-primary/60 transition-colors duration-fast',

  nav: {
    root: 'flex flex-col gap-0.5 p-2',
    link: (active: boolean) =>
      cn(
        'flex items-center gap-2.5 px-3 py-2.5 md:py-2 rounded-lg tap-target',
        'transition-[background-color,color,transform] duration-fast active:scale-[0.97] active:bg-muted',
        active ? 'text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      ),
    label: 'text-[0.9375rem] md:text-[13px] font-medium truncate',
    groupLabel: 'px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-subtle-foreground select-none',
  },

  tabs: {
    strip: 'flex items-center gap-0.5 border-b border-border px-2 pt-2 shrink-0',
    tab: (active: boolean) =>
      cn(
        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md text-[12px] font-medium transition-colors duration-fast cursor-pointer select-none',
        active
          ? 'text-foreground border-b-2 border-foreground -mb-px pb-1.25'
          : 'text-muted-foreground hover:text-foreground'
      ),
    content: 'flex-1 overflow-hidden',
  },

  content: 'flex flex-col flex-1 min-h-0',

  bottom: 'flex items-center shrink-0 px-3 py-3 gap-3 border-t border-border',
}

function NavLinkItem({ icon, label, href }: NavItem) {
  return (
    <NavLink to={href} end {...tourAnchor.nav(href)} className={({ isActive }) => s.nav.link(isActive)}>
      {({ isActive }) => (
        <>
          <Icon icon={icon} size="md" filled={isActive} />
          <span className={s.nav.label}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

interface TabbedSidebarProps {
  tabs: SidebarTab[]
}

function TabbedSidebar({ tabs }: TabbedSidebarProps) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '')
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0]

  return (
    <>
      <div className={s.tabs.strip}>
        {tabs.map((tab) => {
          const isActive = tab.id === activeId
          return (
            <Button unstyled key={tab.id} onClick={() => setActiveId(tab.id)} className={s.tabs.tab(isActive)}>
              <tab.icon className="w-5 h-5" />
              {tab.label}
            </Button>
          )
        })}
      </div>
      {activeTab && <ScrollArea className={s.tabs.content}>{activeTab.content}</ScrollArea>}
    </>
  )
}

interface NavSidebarProps {
  navItems?: NavItem[]
  tabs?: SidebarTab[]
  userSlot?: ReactNode
  brandSlot?: ReactNode
  /**
   * When true the sidebar fills its container (no fixed width, no border-r, no
   * resize handle). Used when NavSidebar is mounted inside NavDrawer.
   */
  fluid?: boolean
}

export function NavSidebar({ navItems, tabs, userSlot, brandSlot, fluid = false }: NavSidebarProps) {
  const { sidebarWidth, setSidebarWidth, sidebarContainerRef, sidebarContent, snapSidebar, setSidebarPortalTarget } =
    useLayout()

  const contentRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    setSidebarPortalTarget(contentRef.current)
    return () => setSidebarPortalTarget(null)
  }, [setSidebarPortalTarget])

  const asideRef = useRef<HTMLElement>(null)

  // Pointer events, not mouse events: on a tablet the edge is dragged with a finger or a pen.
  const onHandlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    const pointerId = e.pointerId

    const aside = asideRef.current
    const container = sidebarContainerRef.current
    const startX = e.clientX
    const startWidth = sidebarWidth
    let lastWidth = startWidth

    // Suppress the CSS transition so the sidebar tracks the cursor instantly
    if (container) container.style.transition = 'none'
    // Prevent text selection and keep col-resize cursor globally during drag
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const next = startWidth + (ev.clientX - startX)

      if (next < SIDEBAR_SNAP_THRESHOLD) {
        cleanup()
        // Undo the direct DOM writes so the aside matches React state again —
        // otherwise it stays stuck at the drag width after re-expanding.
        if (aside) aside.style.width = `${startWidth}px`
        if (container) container.style.width = ''
        snapSidebar()
        return
      }

      lastWidth = Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, next))
      // Direct DOM writes — no React re-render per pixel
      if (aside) aside.style.width = `${lastWidth}px`
      if (container) container.style.width = `${lastWidth}px`
    }

    const cleanup = () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      // Restore the animated transition now that the drag is done
      if (container) container.style.transition = ''
    }

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      cleanup()
      setSidebarWidth(lastWidth)
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp)
  }

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        ref={fluid ? undefined : asideRef}
        className={cn(s.root(fluid), fluid && 'w-full border-e-0')}
        style={fluid ? undefined : { width: sidebarWidth }}
        data-component="NavSidebar"
      >
        {!fluid && (
          <div className={s.handle} onPointerDown={onHandlePointerDown} aria-hidden data-part="resize-handle">
            <div className={s.handleLine} />
          </div>
        )}

        {brandSlot}

        {navItems && navItems.length > 0 && (
          <ScrollArea className="shrink-0 max-h-[50%]">
            <nav className={s.nav.root} aria-label={kitMessages().layout.sectionNavigation}>
              {groupNavItems(navItems).map((group) => (
                <div key={group.label ?? 'main'} className="flex flex-col gap-0.5">
                  {group.label && <div className={s.nav.groupLabel}>{group.label}</div>}
                  {group.items.map((item) => (
                    <NavLinkItem key={item.href} {...item} />
                  ))}
                </div>
              ))}
            </nav>
          </ScrollArea>
        )}

        {tabs && tabs.length > 0 && <TabbedSidebar tabs={tabs} />}

        {!tabs && (
          <div data-part="content" ref={contentRef} className={s.content}>
            {sidebarContent}
          </div>
        )}

        {userSlot && <div className={s.bottom}>{userSlot}</div>}
      </aside>
    </TooltipProvider>
  )
}
