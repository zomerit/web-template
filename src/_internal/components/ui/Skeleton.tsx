import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '@internal/lib'

interface SkeletonProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  loading?: boolean
  width?: string
  height?: string
  children?: ReactNode
}

export function Skeleton({ loading = true, width, height, className, style, children, ...props }: SkeletonProps) {
  if (!loading) return <>{children}</>

  if (!children) {
    return (
      <span
        className={cn('inline-block rounded-md bg-muted motion-safe:animate-pulse', className)}
        style={{ width, height, ...style }}
        {...props}
      />
    )
  }

  return (
    <span className="relative inline-block">
      <span className="invisible">{children}</span>
      <span className={cn('absolute inset-0 rounded-md bg-muted motion-safe:animate-pulse', className)} {...props} />
    </span>
  )
}
