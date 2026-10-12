import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '@internal/lib'
import { Icon, type IconProps } from './Icon'
import { Button } from './Button'
import type { AppIcon } from './icons'
import { NOTIFICATION_GLYPH, type NotificationAction, type NotificationType } from './notification-item'
import { Spinner } from './Spinner'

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
  /** `alert` interrupts a screen reader; the default `status` waits its turn. Use `alert` for a failure the user must notice. */
  role?: 'alert' | 'status' | 'note'
  color?: CalloutColor
  variant?: CalloutVariant
  size?: CalloutSize
}

// eslint-disable-next-line react-refresh/only-export-components -- compound component (Callout.Root/Icon/Text) exported via a single object
function CalloutRoot({
  role = 'status',
  color = 'primary',
  variant = 'soft',
  size = '2',
  className,
  ...props
}: CalloutRootProps) {
  return (
    <div role={role} className={cn('flex items-start', VARIANT[variant][color], SIZE[size], className)} {...props} />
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

const TYPE_COLOR: Record<NotificationType, CalloutColor> = {
  info: 'primary',
  success: 'success',
  warning: 'warning',
  error: 'destructive',
}

interface CalloutMessageProps {
  type: NotificationType
  /** A bold line above the message. */
  title?: string
  actions?: NotificationAction[]
  size?: CalloutSize
  className?: string
  children?: ReactNode
}

/**
 * A message about one part of the page, inline where it applies: a field, a row, a card (RFC 0125).
 * `error` and `warning` are announced as alerts, `info` and `success` as status. For a message
 * about the whole surface use the `notifications` prop or `useNotification()` instead.
 */
// eslint-disable-next-line react-refresh/only-export-components -- compound component (Callout / Callout.Root/Icon/Text) exported via a single object
function CalloutMessage({ type, title, actions, size, className, children }: CalloutMessageProps) {
  return (
    <CalloutRoot
      role={type === 'error' || type === 'warning' ? 'alert' : 'status'}
      color={TYPE_COLOR[type]}
      size={size}
      className={className}
    >
      <CalloutIcon icon={NOTIFICATION_GLYPH[type]} />
      <CalloutText>
        {title && <div className="font-semibold">{title}</div>}
        {children}
        {actions && actions.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2" data-part="actions">
            {actions.map((a) => (
              <Button
                key={a.label}
                type="button"
                size="sm"
                variant="outline"
                startIcon={a.busy ? undefined : a.icon}
                disabled={a.disabled || a.busy}
                onClick={a.handler}
              >
                {a.busy && <Spinner size="sm" />}
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </CalloutText>
    </CalloutRoot>
  )
}

export const Callout = Object.assign(CalloutMessage, {
  Root: CalloutRoot,
  Icon: CalloutIcon,
  Text: CalloutText,
})
