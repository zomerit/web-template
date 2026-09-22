import { cn, useLayoutClass } from '@internal/lib'
import { Close, Keep } from '@internal/ui/icons'
import { useRef } from 'react'
import { Drawer } from 'vaul'
import type { HeaderAction } from './types'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { ScrollArea } from '../ui/ScrollArea'
import { Tooltip } from '../ui/Tooltip'
import { ASIDE_MIN_WIDTH, getAsideMaxWidth, useLayout } from './LayoutContext'
import { useLayoutCapabilities } from './use-layout-capabilities'

const s = {
  root: (open: boolean, pinned: boolean) =>
    cn(
      'flex flex-col overflow-hidden shrink-0',
      'bg-surface',
      'border-l border-border',
      // Below the z-50 overlay tier so Dialogs/Selects opened from inside the aside portal above it.
      pinned ? 'relative' : 'absolute right-0 top-0 bottom-0 z-40 shadow-2xl',
      open ? 'transition-[width] duration-300 ease-in-out' : 'w-0 border-l-0'
    ),
  handle: 'absolute left-0 top-0 bottom-0 w-3 -ml-1.5 cursor-col-resize z-10 flex items-stretch group',
  handleLine:
    'w-px my-0 mx-auto bg-transparent group-hover:bg-primary/40 group-active:bg-primary/60 transition-colors duration-150',
  header: 'flex items-center gap-2 px-3 py-2.5 border-b border-border shrink-0',
  title: 'flex-1 min-w-0 text-sm font-semibold text-foreground truncate',
  actions: 'flex items-center gap-0.5 shrink-0',
  btn: cn(
    'hit-area flex items-center justify-center w-7 h-7 rounded-md cursor-pointer',
    'text-muted-foreground hover:text-foreground',
    'hover:bg-muted transition-colors duration-150'
  ),
  pinActive: 'text-primary hover:text-primary-hover',
  content: 'flex-1 overflow-hidden',
  backdrop: 'absolute inset-0 z-30',
  sheet: {
    overlay: 'fixed inset-0 z-50 bg-overlay',
    content:
      'fixed inset-x-0 bottom-0 z-50 mt-24 flex max-h-[92vh] flex-col outline-none bg-surface border-t border-border rounded-t-xl pb-[var(--safe-bottom)]',
    grabber: 'mx-auto mt-3 mb-1 h-1.5 w-12 shrink-0 rounded-full bg-border',
    // A plain scroller, as in Dialog's sheet: a ScrollArea's viewport is `h-full`, and a percentage
    // height never resolves in a sheet sized by max-height, so long content grew instead of scrolling.
    scroll: 'min-h-0 flex-1 overflow-y-auto overscroll-contain',
  },
}

/** Renders the title + custom/icon/label actions + close button shared by aside & sheet. */
function AsideHeaderActions({
  asideTitle,
  asideActions,
  closeAside,
  showPin,
  asidePinned,
  toggleAsidePinned,
}: {
  asideTitle: string | null
  asideActions: HeaderAction[]
  closeAside: () => void
  showPin: boolean
  asidePinned: boolean
  toggleAsidePinned: () => void
}) {
  return (
    <div className={s.header} data-part="header">
      {asideTitle && <span className={s.title}>{asideTitle}</span>}

      <div className={cn(s.actions, !asideTitle && 'flex-1 justify-end')}>
        {asideActions.map((action, i) =>
          action.custom ? (
            <span key={i}>{action.custom}</span>
          ) : action.icon ? (
            <Tooltip key={i} content={action.tooltip ?? action.label ?? ''}>
              <IconButton
                onClick={action.handler}
                className={s.btn}
                aria-label={action.tooltip ?? action.label}
                icon={action.icon}
                iconSize="sm"
              />
            </Tooltip>
          ) : (
            <Tooltip key={i} content={action.tooltip ?? action.label ?? ''}>
              <Button unstyled onClick={action.handler} className={s.btn} aria-label={action.tooltip ?? action.label}>
                {action.label}
              </Button>
            </Tooltip>
          )
        )}

        {showPin && (
          <Tooltip content={asidePinned ? 'Unpin panel' : 'Pin panel beside content'}>
            <IconButton
              onClick={toggleAsidePinned}
              className={cn(s.btn, asidePinned && s.pinActive)}
              aria-label={asidePinned ? 'Unpin panel' : 'Pin panel'}
              icon={Keep}
              iconSize="sm"
            />
          </Tooltip>
        )}

        <Tooltip content="Close panel">
          <IconButton onClick={closeAside} className={s.btn} aria-label="Close panel" icon={Close} iconSize="sm" />
        </Tooltip>
      </div>
    </div>
  )
}

/** Compact-width presentation: the aside content in a vaul bottom sheet (RFC 0030 §4). */
function AsideSheet({
  open,
  closeAside,
  asideTitle,
  asideActions,
  asideContent,
  asideFlush,
}: {
  open: boolean
  closeAside: () => void
  asideTitle: string | null
  asideActions: HeaderAction[]
  asideContent: React.ReactNode
  asideFlush: boolean
}) {
  // No snap point: vaul moves a drawer down by (1 − snap point) of the viewport, which put the
  // sheet's bottom 8% off-screen. The sheet's max-height already sets how tall it can grow.
  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && closeAside()}>
      <Drawer.Portal>
        <Drawer.Overlay className={s.sheet.overlay} />
        <Drawer.Content
          className={s.sheet.content}
          aria-label="Detail panel"
          data-component="Aside"
          data-part="sheet"
          // vaul keeps focus on the opener by default, which then sits inside the aria-hidden app
          // root. Focus the sheet itself (not its first control, which would pop the keyboard).
          onOpenAutoFocus={(e) => (e.currentTarget as HTMLElement).focus({ preventScroll: true })}
        >
          <div aria-hidden className={s.sheet.grabber} />
          {/* No pin control or resize handle on touch (RFC 0030 §4). */}
          <AsideHeaderActions
            asideTitle={asideTitle}
            asideActions={asideActions}
            closeAside={closeAside}
            showPin={false}
            asidePinned={false}
            toggleAsidePinned={closeAside}
          />
          {asideFlush ? (
            <div className={s.content} data-part="content">
              {asideContent}
            </div>
          ) : (
            <div className={s.sheet.scroll} data-part="content">
              <div className="p-4">{asideContent}</div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}

export function Aside() {
  const {
    isAsideOpen,
    closeAside,
    asideWidth,
    setAsideWidth,
    asideContent,
    asidePinned,
    toggleAsidePinned,
    asideTitle,
    asideActions,
    asideFlush,
  } = useLayout()

  const { asideMode } = useLayoutCapabilities({ asidePinned })
  const { pointer } = useLayoutClass()
  const asideRef = useRef<HTMLElement>(null)

  // Compact width → bottom sheet instead of the right-edge overlay.
  if (asideMode === 'sheet') {
    return (
      <AsideSheet
        open={isAsideOpen}
        closeAside={closeAside}
        asideTitle={asideTitle}
        asideActions={asideActions}
        asideContent={asideContent}
        asideFlush={asideFlush}
      />
    )
  }

  const onHandleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()

    const el = asideRef.current
    const startX = e.clientX
    const startWidth = asideWidth
    let lastWidth = startWidth

    // Suppress CSS transition so the aside tracks the cursor instantly
    if (el) el.style.transition = 'none'
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const onMove = (ev: MouseEvent) => {
      // Dragging left → aside grows; dragging right → shrinks
      const delta = startX - ev.clientX
      lastWidth = Math.max(ASIDE_MIN_WIDTH, Math.min(getAsideMaxWidth(), startWidth + delta))
      // Direct DOM write — no React re-render per pixel
      if (el) el.style.width = `${lastWidth}px`
    }

    const cleanup = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      // Restore animated transition after drag ends
      if (el) el.style.transition = ''
    }

    const onUp = () => {
      cleanup()
      setAsideWidth(lastWidth)
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  return (
    <>
      {isAsideOpen && !asidePinned && (
        <div className={s.backdrop} onClick={closeAside} aria-hidden data-component="Aside" data-part="backdrop" />
      )}
      <aside
        ref={asideRef}
        className={s.root(isAsideOpen, asidePinned)}
        style={isAsideOpen ? { width: asideWidth, maxWidth: '90vw' } : undefined}
        aria-label="Detail panel"
        aria-hidden={!isAsideOpen}
        data-component="Aside"
      >
        {isAsideOpen && (
          <>
            {/* Resize handle is meaningless on touch (RFC 0030 §4). */}
            {pointer === 'fine' && (
              <div className={s.handle} onMouseDown={onHandleMouseDown} aria-hidden data-part="resize-handle">
                <div className={s.handleLine} />
              </div>
            )}

            <AsideHeaderActions
              asideTitle={asideTitle}
              asideActions={asideActions}
              closeAside={closeAside}
              showPin
              asidePinned={asidePinned}
              toggleAsidePinned={toggleAsidePinned}
            />

            {asideFlush ? (
              <div className={s.content} data-part="content">
                {asideContent}
              </div>
            ) : (
              <ScrollArea className={s.content} data-part="content">
                <div className="p-4">{asideContent}</div>
              </ScrollArea>
            )}
          </>
        )}
      </aside>
    </>
  )
}
