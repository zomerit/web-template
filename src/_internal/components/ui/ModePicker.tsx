import type { AppIcon } from '@internal/ui/icons'
import { cn } from '../../lib'
import { IconButton } from './IconButton'
import { Tooltip } from './Tooltip'

/** One choice in a `ModePicker`. `tone` is the fill of the selected button (default `neutral`). */
export type ModeOption<T extends string> = {
  value: T
  icon: AppIcon
  label: string
  tone?: 'neutral' | 'primary' | 'success'
  /** Fill and ink of the selected button when no tone fits — an app's own mode colours. Replaces `tone`. */
  activeClassName?: string
}

type ModeTone = NonNullable<ModeOption<string>['tone']>

const ACTIVE_TONE: Record<ModeTone, string> = {
  neutral: 'bg-surface dark:bg-zinc-600 text-foreground shadow-sm',
  primary: 'bg-primary text-primary-foreground shadow-sm',
  success: 'bg-success text-success-foreground shadow-sm',
}

const s = {
  root: 'flex items-center gap-1 rounded-full bg-muted p-1',
  option: (active: boolean, tone: ModeTone, activeClassName?: string) =>
    cn(
      'size-10 flex items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
      active ? (activeClassName ?? ACTIVE_TONE[tone]) : 'text-subtle-foreground hover:text-foreground'
    ),
}

interface Props<T extends string> {
  value: T
  onChange: (mode: T) => void
  /** The choices, in display order — the app owns what the modes are. */
  modes: ModeOption<T>[]
}

/** A compact row of icon toggles for picking one mode (a speed/quality tier, a view). */
export function ModePicker<T extends string>({ value, onChange, modes }: Props<T>) {
  return (
    <div className={s.root}>
      {modes.map(({ value: v, icon, label, tone = 'neutral', activeClassName }) => (
        <Tooltip key={v} content={label} side="top">
          <IconButton
            icon={icon}
            iconSize="lg"
            className={s.option(value === v, tone, activeClassName)}
            onClick={() => onChange(v)}
            aria-label={label}
          />
        </Tooltip>
      ))}
    </div>
  )
}
