import { cn } from '@internal/lib'
import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ScrollArea } from '../ui'
import { useLayout } from './LayoutContext'
import { SidebarHeader } from './SidebarHeader'
import type { HeaderAction } from './types'

const s = {
  inner: (flush: boolean) => cn('flex flex-col gap-0.5', !flush && 'p-2'),
}

interface SidebarProps {
  title?: string
  actions?: HeaderAction[]
  /** Rendered before the title in the sidebar header (e.g. a back button). */
  leading?: ReactNode
  children: ReactNode
  scrollable?: boolean
  /** Remove the default padding around the sidebar body for full-width content. */
  flush?: boolean
}

export function Sidebar({ title, actions, leading, children, scrollable = true, flush = false }: SidebarProps) {
  const { sidebarPortalTarget, setHideSidebar } = useLayout()

  useEffect(() => {
    setHideSidebar(false)
    return () => setHideSidebar(true)
  }, [setHideSidebar])

  if (!sidebarPortalTarget) return null

  return createPortal(
    <>
      <SidebarHeader title={title ?? ''} actions={actions} leading={leading} />
      {scrollable ? (
        <ScrollArea fit data-component="Sidebar">
          <div className={s.inner(flush)} data-part="body">
            {children}
          </div>
        </ScrollArea>
      ) : (
        children
      )}
    </>,
    sidebarPortalTarget
  )
}
