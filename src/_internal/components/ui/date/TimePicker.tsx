import { cn } from '@internal/lib'
import type { WheelEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../Button'
import { Popover, PopoverContent, PopoverTrigger } from '../Popover'

const s = {
  trigger:
    'shrink-0 h-7 min-w-12 px-2 rounded-md text-xs tabular-nums text-foreground hover:bg-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none',
  panel: 'w-auto p-3',
  inline: 'mt-3 border-t border-border pt-3 select-none',
  root: 'w-[168px]',
  grid: 'relative grid grid-cols-[1fr_auto_1fr] items-stretch gap-1',
  separator: 'flex h-36 items-center justify-center px-0.5 text-lg font-semibold text-muted-foreground',
  wheelWrap:
    'relative h-36 overflow-hidden rounded-md bg-muted/30 [perspective:220px] before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-10 before:bg-gradient-to-b before:from-surface before:to-transparent after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-10 after:bg-gradient-to-t after:from-surface after:to-transparent',
  column:
    'h-full overflow-y-auto overscroll-contain scroll-smooth snap-y snap-mandatory px-1 py-[52px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  selectedBand:
    'pointer-events-none absolute inset-x-1 top-1/2 h-8 -translate-y-1/2 rounded-md border border-border bg-surface/80',
  option: (selected: boolean) =>
    cn(
      'relative z-20 flex h-8 w-full snap-center items-center justify-center rounded-md font-medium tabular-nums transition-[color,opacity,transform,font-size,font-weight] duration-150 outline-none [transform-style:preserve-3d] focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
      selected ? 'text-xl font-semibold text-primary' : 'text-base text-muted-foreground hover:text-foreground'
    ),
}

function setTime(value: Date, hours: number, minutes: number): Date {
  const next = new Date(value)
  next.setHours(hours, minutes, 0, 0)
  return next
}

function stepOption(options: number[], current: number, direction: number): number {
  const index = options.indexOf(current)
  const nextIndex = Math.max(0, Math.min(options.length - 1, index + direction))
  return options[nextIndex] ?? current
}

function wheelDistance(options: number[], option: number, selected: number): number {
  return options.indexOf(option) - options.indexOf(selected)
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

export function TimePicker({
  value,
  onChange,
  onMinuteSelect,
  disabled,
  inline = false,
  className,
}: {
  value: Date
  onChange: (date: Date) => void
  onMinuteSelect?: () => void
  disabled?: boolean
  inline?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const hourRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const minuteRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const wheelAtRef = useRef({ hour: 0, minute: 0 })
  const hours = value.getHours()
  const minutes = value.getMinutes()
  const hourOptions = useMemo(() => Array.from({ length: 24 }, (_, hour) => hour), [])
  const minuteOptions = useMemo(() => Array.from({ length: 60 }, (_, minute) => minute), [])
  const selectedMinute = minuteOptions.includes(minutes)
    ? minutes
    : minuteOptions.reduce((best, minute) => {
        return Math.abs(minute - minutes) < Math.abs(best - minutes) ? minute : best
      }, 0)
  const label = `${String(hours).padStart(2, '0')}:${String(selectedMinute).padStart(2, '0')}`

  useEffect(() => {
    if (!inline && !open) return
    hourRefs.current[hours]?.scrollIntoView({ block: 'center' })
    minuteRefs.current[selectedMinute]?.scrollIntoView({ block: 'center' })
  }, [hours, inline, open, selectedMinute])

  function changeHours(nextHours: number) {
    onChange(setTime(value, nextHours, selectedMinute))
  }

  function changeMinutes(nextMinutes: number, close = !inline) {
    onChange(setTime(value, hours, nextMinutes))
    if (close) onMinuteSelect?.()
    if (close) setOpen(false)
  }

  function canStep(kind: 'hour' | 'minute'): boolean {
    const now = Date.now()
    if (now - wheelAtRef.current[kind] < 80) return false
    wheelAtRef.current[kind] = now
    return true
  }

  function handleHourWheel(event: WheelEvent<HTMLDivElement>) {
    if (disabled || event.deltaY === 0 || !canStep('hour')) return
    event.preventDefault()
    changeHours(stepOption(hourOptions, hours, event.deltaY > 0 ? 1 : -1))
  }

  function handleMinuteWheel(event: WheelEvent<HTMLDivElement>) {
    if (disabled || event.deltaY === 0 || !canStep('minute')) return
    event.preventDefault()
    changeMinutes(stepOption(minuteOptions, selectedMinute, event.deltaY > 0 ? 1 : -1), false)
  }

  const content = (
    <div className={s.root}>
      <div className={s.grid}>
        <div className={s.wheelWrap} aria-label="Hour" onWheel={handleHourWheel}>
          <div className={s.selectedBand} />
          <div className={s.column}>
            {hourOptions.map((hour) => (
              <button
                key={hour}
                ref={(node) => {
                  hourRefs.current[hour] = node
                }}
                type="button"
                disabled={disabled}
                className={s.option(hour === hours)}
                style={wheelItemStyle(wheelDistance(hourOptions, hour, hours))}
                onClick={() => changeHours(hour)}
              >
                {String(hour).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>
        <div className={s.separator}>:</div>
        <div className={s.wheelWrap} aria-label="Minute" onWheel={handleMinuteWheel}>
          <div className={s.selectedBand} />
          <div className={s.column}>
            {minuteOptions.map((minute) => (
              <button
                key={minute}
                ref={(node) => {
                  minuteRefs.current[minute] = node
                }}
                type="button"
                disabled={disabled}
                className={s.option(minute === selectedMinute)}
                style={wheelItemStyle(wheelDistance(minuteOptions, minute, selectedMinute))}
                onClick={() => changeMinutes(minute, true)}
              >
                {String(minute).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )

  if (inline) {
    return <div className={cn(s.inline, className)}>{content}</div>
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="unstyled"
          size="unstyled"
          disabled={disabled}
          aria-label="Select time"
          className={cn(s.trigger, className)}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className={s.panel} align="end">
        {content}
      </PopoverContent>
    </Popover>
  )
}
