/* eslint-disable kit/no-physical-side -- physical on purpose: the thumb follows each segment's measured offsetLeft (RFC 0151 §4.1) */
import { cn, haptic } from '@internal/lib'
import * as Radix from '@radix-ui/react-radio-group'
import type { CSSProperties } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../Icon'
import type { SegmentedItem, SegmentedSize } from './types'

type SegmentedRadius = 'medium' | 'large' | 'full'

const SIZE: Record<SegmentedSize, string> = {
  // 44px under a finger (WCAG 2.5.5); a mouse keeps the dense sizes.
  sm: 'h-7 pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-xs px-2.5',
  md: 'h-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-sm px-3',
  lg: 'h-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-sm px-3.5',
}

const RADIUS: Record<SegmentedRadius, string> = {
  medium: 'rounded-md',
  large: 'rounded-lg',
  full: 'rounded-full',
}

interface SegmentedControlProps {
  items: SegmentedItem[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  size?: SegmentedSize
  radius?: SegmentedRadius
  className?: string
}

export function SegmentedControl({
  items,
  value,
  defaultValue,
  onValueChange,
  size = 'md',
  radius = 'medium',
  className,
}: SegmentedControlProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState({ left: 0, width: 0, visible: false })

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return

    const updateThumb = () => {
      const active = root.querySelector<HTMLElement>('[data-state="checked"]')

      if (!active) {
        setThumb((current) => ({ ...current, visible: false }))
        return
      }

      const rootRect = root.getBoundingClientRect()
      const activeRect = active.getBoundingClientRect()

      setThumb({
        left: activeRect.left - rootRect.left + root.scrollLeft,
        width: activeRect.width,
        visible: true,
      })
    }

    updateThumb()

    const mutationObserver = new MutationObserver(updateThumb)
    mutationObserver.observe(root, { attributes: true, subtree: true, attributeFilter: ['data-state'] })

    const resizeObserver = new ResizeObserver(updateThumb)
    resizeObserver.observe(root)
    root.querySelectorAll<HTMLElement>('[role="radio"]').forEach((item) => resizeObserver.observe(item))

    window.addEventListener('resize', updateThumb)

    return () => {
      mutationObserver.disconnect()
      resizeObserver.disconnect()
      window.removeEventListener('resize', updateThumb)
    }
  }, [items])

  return (
    <Radix.Root
      ref={rootRef}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        haptic('selection') // RFC 0135 §6.2
        onValueChange?.(next)
      }}
      className={cn(
        'relative inline-flex items-center gap-0.5 bg-muted p-1',
        'after:pointer-events-none after:absolute after:bottom-1 after:left-0 after:top-1',
        "after:w-(--segmented-thumb-width) after:translate-x-(--segmented-thumb-left) after:rounded-[inherit] after:bg-surface after:shadow-raised after:transition-all after:duration-base after:ease-out after:content-['']",
        thumb.visible ? 'after:opacity-100' : 'after:opacity-0',
        RADIUS[radius],
        className
      )}
      style={
        {
          '--segmented-thumb-left': `${thumb.left}px`,
          '--segmented-thumb-width': `${thumb.width}px`,
        } as CSSProperties
      }
    >
      {items.map((item) => (
        <Radix.Item
          key={item.value}
          value={item.value}
          className={cn(
            'relative z-raised inline-flex items-center justify-center gap-1.5 font-medium outline-none transition-colors duration-fast cursor-pointer',
            'text-muted-foreground data-[state=checked]:text-foreground',
            'focus-visible:ring-2 focus-visible:ring-ring',
            SIZE[size],
            RADIUS[radius]
          )}
        >
          {item.icon && <Icon icon={item.icon} size="sm" />}
          {item.label}
          {item.trailing}
        </Radix.Item>
      ))}
    </Radix.Root>
  )
}
