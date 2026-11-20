import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '../../lib'
import { Button } from './Button'
import { Icon } from './Icon'
import type { NotificationAction, NotificationItem } from './notification-item'
import { Spinner } from './Spinner'
import { CancelW700, CheckCircleW700, Close, InfoW700, WarningW700, type AppIcon } from './icons'
import { kitMessages } from '@internal/lib'

export type NotificationBarType = NotificationItem['type']

/**
 * Solid fills (the `notice-*` tokens), so the bar outranks everything around it — the soft tint
 * belongs to the inline `Callout`. `glow` is a soft shadow-raised in the bar's own color that lifts it off
 * the page. `info` is inverse-neutral rather than `primary`: a green brand would read as success.
 */
/**
 * `button` styles the kit buttons in `actions`. On the dark fills a translucent wash of the ink
 * reads as a matched chip; on warning's light amber the same wash turns muddy and the outline too
 * heavy, so there the button lifts with white and keeps only a faint ink border.
 */
const ON_DARK_BUTTON = '[&_button]:border-current/40 [&_button]:bg-current/10 [&_button:hover]:bg-current/20'

const TYPES: Record<NotificationBarType, { icon: AppIcon; tone: string; glow: string; button: string }> = {
  info: {
    icon: InfoW700,
    tone: 'bg-notice-info text-notice-info-foreground',
    glow: 'shadow-[0_6px_20px_-10px_var(--color-notice-info)]',
    button: ON_DARK_BUTTON,
  },
  success: {
    icon: CheckCircleW700,
    tone: 'bg-notice-success text-notice-success-foreground',
    glow: 'shadow-[0_6px_20px_-10px_var(--color-notice-success)]',
    button: ON_DARK_BUTTON,
  },
  warning: {
    icon: WarningW700,
    tone: 'bg-notice-warning text-notice-warning-foreground',
    glow: 'shadow-[0_6px_20px_-10px_var(--color-notice-warning)]',
    button: '[&_button]:border-current/15 [&_button]:bg-white/35 [&_button:hover]:bg-white/55',
  },
  error: {
    icon: CancelW700,
    tone: 'bg-notice-error text-notice-error-foreground',
    glow: 'shadow-[0_6px_20px_-10px_var(--color-notice-error)]',
    button: ON_DARK_BUTTON,
  },
}

const s = {
  root: (type: NotificationBarType) =>
    cn(
      'flex items-stretch overflow-hidden rounded-lg text-sm leading-relaxed',
      // Links and kit buttons inside take the bar's ink; their own neutral colors vanish on a fill.
      '[&_a]:underline [&_a]:underline-offset-2',
      TYPES[type].tone,
      TYPES[type].glow
    ),
  /** A darker band of the fill carrying the glyph — the accent edge a border can't give a solid bar. */
  rail: 'flex shrink-0 items-center bg-black/15 px-3 py-3',
  /**
   * Message and actions share a row only while the whole message fits beside them on one line.
   * The message's basis is its unwrapped width, so a longer message pushes the actions under it
   * and wraps across the full bar, not in a column squeezed beside the buttons.
   */
  body: 'flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3',
  message: 'flex min-w-0 flex-auto flex-col gap-0.5',
  title: 'font-semibold',
  /** Pushed to the trailing edge, so once they wrap under the message they end the bar rather than float under its first word. */
  actions: (type: NotificationBarType) =>
    cn(
      'ms-auto flex flex-wrap items-center justify-end gap-2',
      // Descendant selectors outrank the Button's own single-class variant colors, hover included.
      '[&_button]:text-inherit',
      TYPES[type].button
    ),
  /** Sits in the bar's own chrome, past the body's padding, so it never crowds the message. */
  close:
    'hit-area me-2 my-2 grid size-8 shrink-0 self-start place-items-center rounded-md text-inherit opacity-70 transition-colors outline-none hover:bg-current/15 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current',
}

export interface NotificationBarProps extends Omit<ComponentPropsWithoutRef<'div'>, 'title'> {
  type: NotificationBarType
  /** A short bold line above the message. */
  title?: ReactNode
  /** The bar's own buttons, beside the message. */
  actions?: ReactNode
  /** Replaces the type's glyph in the rail — e.g. a `Spinner` for work in progress. */
  icon?: ReactNode
  /** Pass to make the bar dismissible: a close button appears and calls this. */
  onClose?: () => void
}

/** `actions` as kit buttons; they pick up the bar's ink through the `TYPES[type].button` selectors. */
function NotificationActions({ actions }: { actions: NotificationAction[] }) {
  return (
    <>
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
    </>
  )
}

/** The bar's drawing for a `NotificationItem`, used by `NotificationArea` and the toaster. Announcing is the host's job. */
export function NotificationBarView({ item, onClose }: { item: NotificationItem; onClose?: () => void }) {
  const { type, title, message, actions, icon } = item
  return (
    <div data-component="NotificationBar" data-type={type} className={s.root(type)}>
      <span className={s.rail} data-part="rail">
        {icon ?? <Icon icon={TYPES[type].icon} size="md" />}
      </span>
      <div className={s.body} data-part="body">
        <div className={s.message} data-part="message">
          {title && <div className={s.title}>{title}</div>}
          {message && <div>{message}</div>}
        </div>
        {actions && actions.length > 0 && (
          <div className={s.actions(type)} data-part="actions">
            <NotificationActions actions={actions} />
          </div>
        )}
      </div>
      {onClose && (
        <button
          type="button"
          aria-label={kitMessages().common.dismiss}
          className={s.close}
          data-part="close"
          onClick={onClose}
        >
          <Icon icon={Close} size="sm" />
        </button>
      )}
    </div>
  )
}

/**
 * @deprecated Use the `notifications` prop of `Page`/`DialogContent`, `useNotification()`, or an
 * inline `Callout` (RFC 0125).
 *
 * The notification at the top of a page, panel or form: what the user should know about the whole
 * surface before reading it — a failed load, a read-only state, a gate, a change in progress. It
 * always comes first in its surface; a message about one field, row or step is an inline `Callout`
 * where it applies, and one that comes and goes on its own is a toast.
 *
 * Four types, each with its own glyph; `icon` swaps it for something else, such as a spinner. `error` and `warning` are `role="alert"`, announced as they
 * appear; `info` and `success` are `role="status"`. Pass `role` to override. `onClose` adds a close
 * button, for news the user can be done with — never for a state they still have to act on.
 */
export function NotificationBar({
  type,
  title,
  actions,
  icon,
  onClose,
  children,
  className,
  ...props
}: NotificationBarProps) {
  return (
    <div
      role={type === 'error' || type === 'warning' ? 'alert' : 'status'}
      data-component="NotificationBar"
      className={cn(s.root(type), className)}
      {...props}
    >
      <span className={s.rail} data-part="rail">
        {icon ?? <Icon icon={TYPES[type].icon} size="md" />}
      </span>
      <div className={s.body} data-part="body">
        <div className={s.message} data-part="message">
          {title && <div className={s.title}>{title}</div>}
          {children && <div>{children}</div>}
        </div>
        {actions && (
          <div className={s.actions(type)} data-part="actions">
            {actions}
          </div>
        )}
      </div>
      {onClose && (
        <button
          type="button"
          aria-label={kitMessages().common.dismiss}
          className={s.close}
          data-part="close"
          onClick={onClose}
        >
          <Icon icon={Close} size="sm" />
        </button>
      )}
    </div>
  )
}
