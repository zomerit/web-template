import { cn, kitMessages } from '@internal/lib'
import { CalendarToday, Close, Search } from '@internal/ui/icons'
import { useState } from 'react'
import { Button } from '../../Button'
import { IconButton } from '../../IconButton'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../../Popover'
import { DatePicker } from '../../date/DatePicker'
import { TimePicker } from '../../date/TimePicker'
import { InputDate } from '../../date/InputDate'
import { InputText } from '../../input-text/InputText'
import { Select } from '../../select/Select'
import { type DateRangeValue, type FilterField, type FilterValue, type NumberRange } from '../types'
import { WeekField } from './WeekField'
const s = {
  numberWrap: (tinted: boolean) =>
    cn(
      'inline-flex items-center gap-1 h-8 pointer-coarse:min-h-11 px-2 rounded-lg border text-xs transition-colors duration-fast focus-within:ring-2 focus-within:ring-ring',
      tinted ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border' : 'bg-surface border-input'
    ),
  numberInput: 'w-16 bg-transparent outline-none placeholder:text-subtle-foreground',
  timeRow: 'mt-3 flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground',
  timeField: 'flex items-center gap-1',
  rangeWrap: (tinted: boolean) =>
    cn(
      'inline-flex items-center gap-1 h-8 pointer-coarse:min-h-11 px-2.5 rounded-lg border text-xs transition-colors duration-fast focus-within:ring-2 focus-within:ring-ring',
      tinted
        ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border'
        : 'bg-surface border-input hover:border-border-strong'
    ),
  rangeTrigger: 'inline-flex items-center gap-1.5 self-stretch cursor-pointer outline-none',
  // A small round ×; hit-area keeps the 44px touch target without growing the field.
  clear:
    'hit-area shrink-0 flex items-center justify-center w-5 h-5 pointer-coarse:min-w-0 pointer-coarse:min-h-0 rounded-full text-muted-foreground hover:text-foreground transition-colors',
}

export type FilterControlProps = {
  field: FilterField
  value: FilterValue | undefined
  onChange: (value: FilterValue | undefined) => void
}

export function FilterControl({ field, value, onChange }: FilterControlProps) {
  if (field.type === 'text') {
    return (
      <InputText
        icon={Search}
        placeholder={field.label}
        size="sm"
        clearable
        tintWhenFilled
        value={(value as string) ?? ''}
        onValueChange={(v) => onChange(v === '' ? undefined : v)}
      />
    )
  }

  if (field.type === 'select') {
    return (
      <Select
        items={field.options?.map((o) => ({ value: o.value, label: o.label })) ?? []}
        placeholder={field.label}
        // The placeholder is no name: a combobox needs one of its own (WCAG 4.1.2).
        aria-label={field.label}
        size="sm"
        clearable
        tintWhenSelected
        value={value as string | undefined}
        onValueChange={(v) => onChange(v)}
      />
    )
  }

  if (field.type === 'multi-select') {
    return (
      <Select
        multiple
        items={field.options?.map((o) => ({ value: o.value, label: o.label })) ?? []}
        placeholder={field.label}
        aria-label={field.label}
        size="sm"
        tintWhenSelected
        value={(value as string[]) ?? []}
        onValueChange={(v) => onChange(v.length > 0 ? v : undefined)}
      />
    )
  }

  if (field.type === 'number') {
    return (
      <div className={s.numberWrap(value !== undefined)}>
        <input
          type="number"
          placeholder={field.label}
          className={s.numberInput}
          value={(value as number) ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        />
      </div>
    )
  }

  if (field.type === 'number-range') {
    const range = (value as NumberRange) ?? {}
    const filled = range.min !== undefined || range.max !== undefined
    function setRange(next: NumberRange) {
      onChange(next.min === undefined && next.max === undefined ? undefined : next)
    }
    return (
      <div className={s.numberWrap(filled)}>
        <input
          type="number"
          placeholder={kitMessages().dataTable.min}
          className={s.numberInput}
          value={range.min ?? ''}
          onChange={(e) => setRange({ ...range, min: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
        <span>–</span>
        <input
          type="number"
          placeholder={kitMessages().dataTable.max}
          className={s.numberInput}
          value={range.max ?? ''}
          onChange={(e) => setRange({ ...range, max: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
      </div>
    )
  }

  if (field.type === 'date') {
    return (
      <InputDate
        placeholder={field.label}
        size="sm"
        required={field.required}
        value={value !== undefined ? new Date(value as number) : null}
        onValueChange={(d) => onChange(d ? d.getTime() : undefined)}
      />
    )
  }

  if (field.type === 'date-time') {
    return (
      <InputDate
        withTime
        placeholder={field.label}
        size="sm"
        required={field.required}
        value={value !== undefined ? new Date(value as number) : null}
        onValueChange={(d) => onChange(d ? d.getTime() : undefined)}
      />
    )
  }

  if (field.type === 'date-range' || field.type === 'date-time-range') {
    return (
      <DateRangeFilterControl
        field={field}
        withTime={field.type === 'date-time-range'}
        value={value as DateRangeValue | undefined}
        onChange={onChange}
      />
    )
  }

  // week
  return (
    <WeekField
      value={value as number | undefined}
      placeholder={field.label}
      weekStartsOn={field.weekStartsOn}
      onValueChange={(v) => onChange(v)}
    />
  )
}

function atTime(date: Date, hours: number, minutes: number): Date {
  const next = new Date(date)
  next.setHours(hours, minutes, 0, 0)
  return next
}

function DateRangeFilterControl({
  field,
  withTime,
  value,
  onChange,
}: {
  field: FilterField
  withTime: boolean
  value: DateRangeValue | undefined
  onChange: (value: DateRangeValue | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  // Captured once on mount (lazy initializer) so it stays a stable fallback rather than an
  // impure Date.now() read on every render.
  const [openedAt] = useState(() => Date.now())
  const range = value ? { from: new Date(value.from ?? openedAt), to: value.to ? new Date(value.to) : null } : null

  function format(date: Date) {
    const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    if (!withTime) return day
    return `${day} ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })}`
  }

  function label() {
    if (!range) return field.label
    const fromLabel = format(range.from)
    if (!range.to) return fromLabel
    return `${fromLabel} – ${format(range.to)}`
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={s.rangeWrap(!!range)}>
          <PopoverTrigger asChild>
            <Button unstyled type="button" className={s.rangeTrigger} startIcon={CalendarToday}>
              {label()}
            </Button>
          </PopoverTrigger>
          {range && !field.required && (
            <IconButton
              type="button"
              aria-label={kitMessages().dataTable.clearFilter(field.label)}
              onClick={() => onChange(undefined)}
              className={s.clear}
              icon={Close}
              iconSize="xs"
            />
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent className="w-auto max-md:w-[calc(100vw-16px)] p-3">
        <DatePicker
          mode="range"
          value={range}
          onValueChange={(r) => {
            if (!r) {
              onChange(undefined)
              return
            }
            if (!withTime) {
              onChange({ from: r.from.getTime(), to: r.to ? r.to.getTime() : undefined })
              if (r.to) setOpen(false)
              return
            }
            // Keep the picked times across day changes; a fresh range spans whole days.
            const from = range ? atTime(r.from, range.from.getHours(), range.from.getMinutes()) : atTime(r.from, 0, 0)
            const to = r.to
              ? range?.to
                ? atTime(r.to, range.to.getHours(), range.to.getMinutes())
                : atTime(r.to, 23, 59)
              : undefined
            onChange({ from: from.getTime(), to: to?.getTime() })
          }}
        />
        {withTime && range && (
          <div className={s.timeRow}>
            <span className={s.timeField}>
              {kitMessages().dataTable.from}
              <TimePicker value={range.from} onChange={(d) => onChange({ from: d.getTime(), to: value?.to })} />
            </span>
            {range.to && (
              <span className={s.timeField}>
                {kitMessages().dataTable.to}
                <TimePicker value={range.to} onChange={(d) => onChange({ from: value?.from, to: d.getTime() })} />
              </span>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
