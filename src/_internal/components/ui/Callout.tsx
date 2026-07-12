import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@internal/lib'
import { Icon, type IconProps } from './Icon'
import type { AppIcon } from './icons'

export type CalloutColor = 'default' | 'primary' | 'success' | 'warning' | 'destructive'
export type CalloutVariant = 'soft' | 'surface' | 'outline'
export type CalloutSize = '1' | '2' | '3'

const SOFT: Record<CalloutColor, string> = {
  default: 'bg-muted text-foreground',
  primary: 'bg-primary-subtle text-primary-subtle-foreground',
  success: 'bg-success-subtle text-success-subtle-foreground',
  warning: 'bg-warning-subtle text-warning-subtle-foreground',
  destructive: 'bg-destructive-subtle text-destructive-subtle-foreground',
}

const SURFACE: Record<CalloutColor, string> = {
  default: 'bg-surface text-foreground border border-border',
  primary: 'bg-surface text-primary border border-primary-border',
  success: 'bg-surface text-success border border-success-border',
  warning: 'bg-surface text-warning border border-warning-border',
  destructive: 'bg-surface text-destructive border border-destructive-border',
}

const OUTLINE: Record<CalloutColor, string> = {
  default: 'text-foreground border border-border',
  primary: 'text-primary border border-primary-border',
  success: 'text-success border border-success-border',
  warning: 'text-warning border border-warning-border',
  destructive: 'text-destructive border border-destructive-border',
}

const VARIANT: Record<CalloutVariant, Record<CalloutColor, string>> = {
  soft: SOFT,
  surface: SURFACE,
  outline: OUTLINE,
}

const SIZE: Record<CalloutSize, string> = {
  '1': 'gap-2 rounded-md p-3 text-xs',
  '2': 'gap-2.5 rounded-lg p-4 text-sm',
  '3': 'gap-3 rounded-xl p-5 text-base',
}

interface CalloutRootProps extends ComponentPropsWithoutRef<'div'> {
  color?: CalloutColor
  variant?: CalloutVariant
  size?: CalloutSize
}

// eslint-disable-next-line react-refresh/only-export-components -- compound component (Callout.Root/Icon/Text) exported via a single object
function CalloutRoot({ color = 'primary', variant = 'soft', size = '2', className, ...props }: CalloutRootProps) {
  return (
    <div role="alert" className={cn('flex items-start', VARIANT[variant][color], SIZE[size], className)} {...props} />
  )
}

interface CalloutIconProps extends ComponentPropsWithoutRef<'span'> {
  icon?: AppIcon
  iconSize?: IconProps['size']
}

// eslint-disable-next-line react-refresh/only-export-components -- compound component (Callout.Root/Icon/Text) exported via a single object
function CalloutIcon({ icon, iconSize = 'sm', className, children, ...props }: CalloutIconProps) {
  return (
    <span className={cn('flex shrink-0 items-center [&>*]:size-[1.2em] mt-px', className)} {...props}>
      {icon ? <Icon icon={icon} size={iconSize} /> : children}
    </span>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- compound component (Callout.Root/Icon/Text) exported via a single object
function CalloutText({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div className={cn('min-w-0 flex-1 leading-relaxed', className)} {...props} />
}

export const Callout = {
  Root: CalloutRoot,
  Icon: CalloutIcon,
  Text: CalloutText,
}
