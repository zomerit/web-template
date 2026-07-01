import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@internal/lib'

export type BadgeColor = 'default' | 'primary' | 'success' | 'warning' | 'destructive'
export type BadgeVariant = 'soft' | 'solid' | 'surface' | 'outline'
export type BadgeSize = '1' | '2'

const SOFT: Record<BadgeColor, string> = {
  default: 'bg-muted text-muted-foreground',
  primary: 'bg-primary-subtle text-primary-subtle-foreground',
  success: 'bg-success-subtle text-success-subtle-foreground',
  warning: 'bg-warning-subtle text-warning-subtle-foreground',
  destructive: 'bg-destructive-subtle text-destructive-subtle-foreground',
}

const SOLID: Record<BadgeColor, string> = {
  default: 'bg-foreground text-inverted-foreground',
  primary: 'bg-primary text-primary-foreground',
  success: 'bg-success text-success-foreground',
  warning: 'bg-warning text-warning-foreground',
  destructive: 'bg-destructive text-destructive-foreground',
}

const SURFACE: Record<BadgeColor, string> = {
  default: 'bg-surface text-foreground border border-border',
  primary: 'bg-surface text-primary border border-primary-border',
  success: 'bg-surface text-success border border-success-border',
  warning: 'bg-surface text-warning border border-warning-border',
  destructive: 'bg-surface text-destructive border border-destructive-border',
}

const OUTLINE: Record<BadgeColor, string> = {
  default: 'text-foreground border border-border',
  primary: 'text-primary border border-primary-border',
  success: 'text-success border border-success-border',
  warning: 'text-warning border border-warning-border',
  destructive: 'text-destructive border border-destructive-border',
}

const VARIANT: Record<BadgeVariant, Record<BadgeColor, string>> = {
  soft: SOFT,
  solid: SOLID,
  surface: SURFACE,
  outline: OUTLINE,
}

const SIZE: Record<BadgeSize, string> = {
  '1': 'text-[11px] px-2 py-0.5',
  '2': 'text-xs px-2.5 py-1',
}

interface BadgeProps extends ComponentPropsWithoutRef<'span'> {
  color?: BadgeColor
  variant?: BadgeVariant
  size?: BadgeSize
}

export function Badge({ color = 'default', variant = 'soft', size = '1', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap',
        VARIANT[variant][color],
        SIZE[size],
        className
      )}
      {...props}
    />
  )
}
