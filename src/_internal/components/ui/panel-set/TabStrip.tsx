import type { ComponentPropsWithoutRef, CSSProperties } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import * as Radix from '@radix-ui/react-tabs'
import { cn } from '@internal/lib'

/**
 * The tab strip the `tabs` view draws: Radix Tabs with the kit's sliding underline. Private to
 * PanelSet — pages use `<PanelSet view="tabs">`, never these parts (RFC 0098).
 */
export function TabsRoot(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function TabsList({ className, style, ...props }: ComponentPropsWithoutRef<typeof Radix.List>) {
  const listRef = useRef<HTMLDivElement>(null)
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false })

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return

    const updateIndicator = () => {
      const active = list.querySelector<HTMLElement>('[data-state="active"]')

      if (!active) {
        setIndicator((current) => ({ ...current, visible: false }))
        return
      }

      const listRect = list.getBoundingClientRect()
      const activeRect = active.getBoundingClientRect()

      setIndicator({
        left: activeRect.left - listRect.left + list.scrollLeft,
        width: activeRect.width,
        visible: true,
      })
    }

    updateIndicator()

    const mutationObserver = new MutationObserver(updateIndicator)
    mutationObserver.observe(list, { attributes: true, subtree: true, attributeFilter: ['data-state'] })

    const resizeObserver = new ResizeObserver(updateIndicator)
    resizeObserver.observe(list)
    list.querySelectorAll<HTMLElement>('[role="tab"]').forEach((tab) => resizeObserver.observe(tab))

    list.addEventListener('scroll', updateIndicator, { passive: true })
    window.addEventListener('resize', updateIndicator)

    return () => {
      mutationObserver.disconnect()
      resizeObserver.disconnect()
      list.removeEventListener('scroll', updateIndicator)
      window.removeEventListener('resize', updateIndicator)
    }
  }, [props.children])

  return (
    <Radix.List
      ref={listRef}
      className={cn(
        // Scrolls sideways instead of pushing the page wider on a narrow screen (WCAG 1.4.10).
        'relative inline-flex max-w-full overflow-x-auto no-scrollbar items-center gap-5 border-b border-border bg-transparent',
        "after:absolute after:bottom-[-1px] after:h-1 after:rounded-full after:bg-primary after:transition-all after:duration-base after:ease-out after:content-['']",
        'after:start-[var(--tabs-indicator-left)] after:w-[var(--tabs-indicator-width)]',
        indicator.visible ? 'after:opacity-100' : 'after:opacity-0',
        className
      )}
      style={
        {
          ...style,
          '--tabs-indicator-left': `${indicator.left}px`,
          '--tabs-indicator-width': `${indicator.width}px`,
        } as CSSProperties
      }
      {...props}
    />
  )
}

export function TabsTrigger({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return (
    <Radix.Trigger
      className={cn(
        'inline-flex shrink-0 items-center justify-center px-1 pb-2 pt-1 pointer-coarse:min-h-11 text-base font-medium transition-colors duration-fast outline-none cursor-pointer select-none',
        'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring rounded-sm',
        'text-muted-foreground hover:text-primary',
        'data-[state=active]:text-primary',
        className
      )}
      {...props}
    />
  )
}

export function TabsContent({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Content>) {
  return (
    <Radix.Content
      className={cn('mt-4 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm', className)}
      {...props}
    />
  )
}
