import { cn } from '@internal/lib'
import { CalendarToday, Search } from '@internal/ui/icons'
import { useState } from 'react'
import { Button } from '../../Button'
import { Popover, PopoverContent, PopoverTrigger } from '../../Popover'
import { DatePicker } from '../../date/DatePicker'
import { InputDate } from '../../date/InputDate'
import { InputText } from '../../input-text/InputText'
import { Select } from '../../select/Select'
import { type DateRangeValue, type FilterField, type FilterValue, type NumberRange } from '../types'
import { WeekField } from './WeekField'
const s = {
  numberWrap: (tinted: boolean) =>
    cn(
      'inline-flex items-center gap-1 h-8 pointer-coarse:min-h-11 px-2 rounded-lg border text-xs transition-colors duration-150 focus-within:ring-2 focus-within:ring-ring',
      tinted ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border' : 'bg-surface border-input'
    ),
  numberInput: 'w-16 bg-transparent outline-none placeholder:text-subtle-foreground',
  rangeTrigger: (tinted: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 h-8 pointer-coarse:min-h-11 px-2.5 rounded-lg border text-xs cursor-pointer transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring',
      tinted
        ? 'bg-primary-subtle text-primary-subtle-foreground border-primary-border'
        : 'bg-surface border-input hover:border-border-strong'
    ),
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
          placeholder="Min"
          className={s.numberInput}
          value={range.min ?? ''}
          onChange={(e) => setRange({ ...range, min: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
        <span>–</span>
        <input
          type="number"
          placeholder="Max"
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
        clearable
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
        clearable
        value={value !== undefined ? new Date(value as number) : null}
        onValueChange={(d) => onChange(d ? d.getTime() : undefined)}
      />
    )
  }

  if (field.type === 'date-range') {
    return <DateRangeFilterControl field={field} value={value as DateRangeValue | undefined} onChange={onChange} />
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

function DateRangeFilterControl({
  field,
  value,
  onChange,
}: {
  field: FilterField
  value: DateRangeValue | undefined
  onChange: (value: DateRangeValue | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  // Captured once on mount (lazy initializer) so it stays a stable fallback rather than an
  // impure Date.now() read on every render.
  const [openedAt] = useState(() => Date.now())
  const range = value ? { from: new Date(value.from ?? openedAt), to: value.to ? new Date(value.to) : null } : null

  function label() {
    if (!range) return field.label
    const fromLabel = range.from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    if (!range.to) return fromLabel
    const toLabel = range.to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    return `${fromLabel} – ${toLabel}`
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button unstyled type="button" className={s.rangeTrigger(!!range)} startIcon={CalendarToday}>
          {label()}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3">
        <DatePicker
          mode="range"
          value={range}
          onValueChange={(r) => {
            if (!r) {
              onChange(undefined)
              return
            }
            onChange({ from: r.from.getTime(), to: r.to ? r.to.getTime() : undefined })
            if (r.to) setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
