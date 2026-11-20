import { cn, kitMessages } from '@internal/lib'
import type { KeyboardEvent } from 'react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../Button'
import { Popover, PopoverContent, PopoverTrigger } from '../Popover'

const s = {
  trigger:
    'shrink-0 h-7 min-w-12 px-2 rounded-md text-xs tabular-nums text-foreground hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none',
  panel: 'w-auto p-3',
  inline: 'mt-3 border-t border-border pt-3 select-none',
  root: 'flex w-[168px] flex-col gap-3',
  grid: 'relative grid grid-cols-[1fr_auto_1fr] items-stretch gap-1',
  separator: 'flex h-36 items-center justify-center px-0.5 text-lg font-semibold text-muted-foreground',
  wheelWrap:
    'relative h-36 overflow-hidden rounded-md bg-muted/30 [perspective:220px] focus-within:ring-2 focus-within:ring-ring before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-raised before:h-10 before:bg-gradient-to-b before:from-surface before:to-transparent after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-raised after:h-10 after:bg-gradient-to-t after:from-surface after:to-transparent',
  // py-14 = (h-36 − h-8) / 2, so the first and last options can reach the centre band.
  // overflow-x-hidden + touch-pan-y: the scaled selected option is wider than the column, and
  // overflow-y-auto alone makes x `auto` too, so a finger drag could pan it sideways.
  column:
    'relative h-full overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain snap-y snap-mandatory px-1 py-14 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  selectedBand:
    'pointer-events-none absolute inset-x-1 top-1/2 h-8 -translate-y-1/2 rounded-md border border-border bg-surface/80',
  option: (selected: boolean) =>
    cn(
      'relative z-float flex h-8 w-full cursor-pointer snap-center items-center justify-center rounded-md font-medium tabular-nums transition-[color,opacity,transform,font-size,font-weight] duration-fast [transform-style:preserve-3d]',
      selected ? 'text-xl font-semibold text-primary' : 'text-base text-muted-foreground hover:text-foreground'
    ),
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const MINUTES = Array.from({ length: 60 }, (_, minute) => minute)

function setTime(value: Date, hours: number, minutes: number): Date {
  const next = new Date(value)
  next.setHours(hours, minutes, 0, 0)
  return next
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function wheelItemStyle(distance: number) {
  const capped = Math.max(-3, Math.min(3, distance))
  const absolute = Math.abs(capped)
  const selected = absolute === 0
  return {
    opacity: String(Math.max(0.32, 1 - absolute * 0.18)),
    transform: `rotateX(${-capped * 18}deg) scale(${selected ? 1.14 : Math.max(0.82, 1 - absolute * 0.055)}) translateZ(${
      selected ? 12 : 0
    }px)`,
  }
}

/** Index of the option whose centre is closest to the column's centre band. */
function centredIndex(column: HTMLElement): number {
  const centre = column.scrollTop + column.clientHeight / 2
  let best = 0
  let bestDistance = Infinity
  Array.from(column.children).forEach((child, index) => {
    const el = child as HTMLElement
    const distance = Math.abs(el.offsetTop + el.offsetHeight / 2 - centre)
    if (distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  })
  return best
}

function scrollToIndex(column: HTMLElement, index: number, behavior: ScrollBehavior) {
  const el = column.children[index] as HTMLElement | undefined
  if (!el) return
  column.scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - column.clientHeight / 2, behavior })
}

/**
 * One scroll wheel. The native scroll position is the source of truth: the option in the
 * centre band is the selected one, reported through `onChange` as the user scrolls. Clicks
 * and arrow keys scroll the wheel rather than setting the value directly, so the two can't
 * drift apart.
 */
function WheelColumn({
  label,
  options,
  value,
  onChange,
  onConfirm,
  disabled,
}: {
  label: string
  options: number[]
  value: number
  onChange: (value: number) => void
  onConfirm: () => void
  disabled?: boolean
}) {
  const id = useId()
  const columnRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef(0)
  const reportedRef = useRef(value)
  const selectedIndex = Math.max(0, options.indexOf(value))
  const initialIndexRef = useRef(selectedIndex)

  // Land on the value instantly when the wheel mounts (i.e. when the picker opens), then again
  // on the next frame in case the popover was still being positioned/laid out.
  useLayoutEffect(() => {
    const column = columnRef.current
    if (!column) return
    scrollToIndex(column, initialIndexRef.current, 'instant')
    const frame = requestAnimationFrame(() => scrollToIndex(column, initialIndexRef.current, 'instant'))
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  function handleScroll() {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const column = columnRef.current
      if (!column) return
      const next = options[centredIndex(column)]
      if (next === undefined || next === reportedRef.current) return
      reportedRef.current = next
      onChange(next)
    })
  }

  function scrollTo(index: number) {
    const column = columnRef.current
    if (!column || disabled) return
    scrollToIndex(column, Math.max(0, Math.min(options.length - 1, index)), 'smooth')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step: Record<string, number> = {
      ArrowUp: -1,
      ArrowDown: 1,
      PageUp: -5,
      PageDown: 5,
      Home: -options.length,
      End: options.length,
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      onConfirm()
      return
    }
    if (!(event.key in step)) return
    event.preventDefault()
    scrollTo(selectedIndex + step[event.key])
  }

  return (
    <div className={s.wheelWrap}>
      <div className={s.selectedBand} />
      <div
        ref={columnRef}
        role="listbox"
        aria-label={label}
        aria-activedescendant={`${id}-${value}`}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : 0}
        className={cn(s.column, disabled && 'pointer-events-none opacity-50')}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
      >
        {options.map((option, index) => (
          <div
            key={option}
            id={`${id}-${option}`}
            role="option"
            aria-selected={option === value}
            className={s.option(option === value)}
            style={wheelItemStyle(index - selectedIndex)}
            onClick={() => scrollTo(index)}
          >
            {pad(option)}
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The wheels plus the OK button. Holds its own draft, seeded from `value` when it mounts, so
 * scrolling never leaks out — `onConfirm` only fires on OK (or Enter on a wheel).
 */
function TimePanel({
  value,
  onConfirm,
  disabled,
}: {
  value: Date
  onConfirm: (date: Date) => void
  disabled?: boolean
}) {
  const [hour, setHour] = useState(() => value.getHours())
  const [minute, setMinute] = useState(() => value.getMinutes())

  function confirm() {
    if (disabled) return
    onConfirm(setTime(value, hour, minute))
  }

  return (
    <div className={s.root}>
      <div className={s.grid}>
        <WheelColumn
          label="Hour"
          options={HOURS}
          value={hour}
          onChange={setHour}
          onConfirm={confirm}
          disabled={disabled}
        />
        <div className={s.separator}>:</div>
        <WheelColumn
          label="Minute"
          options={MINUTES}
          value={minute}
          onChange={setMinute}
          onConfirm={confirm}
          disabled={disabled}
        />
      </div>
      <Button type="button" size="sm" disabled={disabled} onClick={confirm}>
        {kitMessages().common.ok}
      </Button>
    </div>
  )
}

function startOfWorkday(): Date {
  const date = new Date()
  date.setHours(9, 0, 0, 0)
  return date
}

export function TimePicker({
  value,
  onChange,
  onConfirm,
  onMinuteSelect,
  disabled,
  inline = false,
  placeholder,
  className,
}: {
  /** `null` shows `placeholder` until a time is chosen; the panel then starts at 09:00. */
  value: Date | null
  /** Fires once, with the confirmed time, when the user presses OK — never while scrolling. */
  onChange: (date: Date) => void
  /** Called after `onChange` on OK — lets an enclosing popover (e.g. InputDate) close. */
  onConfirm?: () => void
  /** @deprecated Use `onConfirm` — the picker no longer commits on a minute click. */
  onMinuteSelect?: () => void
  disabled?: boolean
  inline?: boolean
  /** What the trigger says while `value` is null. */
  placeholder?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const label = value ? `${pad(value.getHours())}:${pad(value.getMinutes())}` : (placeholder ?? '--:--')
  const shown = value ?? startOfWorkday()

  function confirm(date: Date) {
    onChange(date)
    ;(onConfirm ?? onMinuteSelect)?.()
    setOpen(false)
  }

  if (inline) {
    return (
      <div className={cn(s.inline, className)}>
        <TimePanel value={shown} onConfirm={confirm} disabled={disabled} />
      </div>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="unstyled"
          size="unstyled"
          disabled={disabled}
          aria-label={kitMessages().date.selectTime}
          className={cn(s.trigger, className)}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className={s.panel} align="end">
        <TimePanel value={shown} onConfirm={confirm} disabled={disabled} />
      </PopoverContent>
    </Popover>
  )
}
