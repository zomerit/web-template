import { cn } from '@internal/lib'
import { Icon } from '../Icon'
import { Checkbox } from '../Checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '../Popover'
import { SelectSearch } from './SelectSearch'
import { useSelectSearch } from './use-select-search'
import { SIZE, RADIUS, TRIGGER_STATE } from './style'
import { isSelectOption, type MultiSelectProps, type SelectOption } from './types'
import { Button } from '../Button'
import { useState } from 'react'
import { ArrowDropDown } from '@internal/ui/icons'

const s = {
  trigger: (tinted: boolean, readOnly: boolean) =>
    cn(
      'inline-flex items-center justify-between gap-2 w-full border outline-none transition-colors duration-150 cursor-pointer',
      tinted
        ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90'
        : 'bg-surface border-input hover:border-border-strong',
      'focus:border-primary',
      TRIGGER_STATE.disabled,
      readOnly && TRIGGER_STATE.readOnly
    ),
  label: (empty: boolean) => cn('truncate', empty && 'text-subtle-foreground'),
  caret: (tinted: boolean) => cn('shrink-0', tinted ? 'text-primary-foreground' : 'text-primary'),
  content: 'p-0 w-64',
  list: 'max-h-64 overflow-y-auto p-1',
  item: 'flex items-center gap-2 rounded-md cursor-pointer select-none transition-colors duration-100 hover:bg-muted',
  empty: 'px-3 py-2 text-sm text-muted-foreground',
  footer: 'flex items-center justify-end border-t border-border px-3 py-1.5',
  clear: 'text-xs text-primary hover:text-primary transition-colors cursor-pointer',
}

function defaultSummary(selected: SelectOption[]): string {
  if (selected.length === 0) return ''
  if (selected.length === 1) return selected[0].label
  return `${selected[0].label} · ${selected.length}`
}

export function SelectMulti(props: MultiSelectProps) {
  const {
    items,
    placeholder,
    size = 'md',
    radius = 'medium',
    search = 'auto',
    searchThreshold = 8,
    searchPlaceholder,
    tintWhenSelected = false,
    'aria-label': ariaLabel,
    id,
    'aria-describedby': ariaDescribedBy,
    disabled,
    readOnly = false,
    loading,
    className,
    value,
    defaultValue,
    onValueChange,
    summary = defaultSummary,
  } = props

  const [internalValue, setInternalValue] = useState<string[]>(defaultValue ?? [])
  const current = value !== undefined ? value : internalValue
  const { query, setQuery, filtered } = useSelectSearch(items)
  const [open, setOpen] = useState(false)

  const options = items.filter(isSelectOption)
  const optionCount = options.length
  const showSearch = search === true || (search === 'auto' && optionCount > searchThreshold)
  const selectedOptions = options.filter((o) => current.includes(o.value))

  function emit(next: string[]) {
    if (value === undefined) setInternalValue(next)
    onValueChange?.(next)
  }

  function toggle(optionValue: string) {
    const exists = current.includes(optionValue)
    emit(exists ? current.filter((v) => v !== optionValue) : [...current, optionValue])
  }

  return (
    <Popover open={open} onOpenChange={(next) => setOpen(next && !readOnly)}>
      <PopoverTrigger asChild>
        <Button
          unstyled
          type="button"
          aria-label={ariaLabel}
          id={id}
          aria-describedby={ariaDescribedBy}
          disabled={disabled || loading}
          aria-readonly={readOnly || undefined}
          className={cn(
            s.trigger(tintWhenSelected && current.length > 0, readOnly),
            SIZE[size].trigger,
            RADIUS[radius],
            className
          )}
        >
          <span className={s.label(selectedOptions.length === 0)}>
            {selectedOptions.length === 0 ? placeholder : summary(selectedOptions)}
          </span>
          {!readOnly && (
            <Icon
              icon={ArrowDropDown}
              size={SIZE[size].caret}
              className={s.caret(tintWhenSelected && current.length > 0)}
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className={s.content}>
        {showSearch && <SelectSearch query={query} onQueryChange={setQuery} placeholder={searchPlaceholder} />}
        <div className={s.list}>
          {filtered.length === 0 && <div className={s.empty}>No results</div>}
          {filtered.map((item, i) => {
            if ('separator' in item) return <div key={i} className="my-1 h-px bg-border" />
            if ('groupLabel' in item)
              return (
                <div
                  key={i}
                  className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground"
                >
                  {item.groupLabel}
                </div>
              )
            return (
              <label key={item.value} className={cn(s.item, SIZE[size].item)}>
                <Checkbox
                  checked={current.includes(item.value)}
                  disabled={item.disabled}
                  onCheckedChange={() => toggle(item.value)}
                />
                {item.icon && <Icon icon={item.icon} size={SIZE[size].icon} />}
                <span>{item.label}</span>
              </label>
            )
          })}
        </div>
        {current.length > 0 && (
          <div className={s.footer}>
            <Button unstyled type="button" className={s.clear} onClick={() => emit([])}>
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
