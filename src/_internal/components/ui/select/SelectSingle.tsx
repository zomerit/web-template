import { cn, kitMessages } from '@internal/lib'
import { ArrowDropDown, Close } from '@internal/ui/icons'
import * as Radix from '@radix-ui/react-select'
import { Fragment, useRef, useState, type MouseEvent } from 'react'
import { Icon } from '../Icon'
import { useSafeAreaPadding } from '../safe-area-padding'
import { SelectSearch } from './SelectSearch'
import { EDGE_GAP, RADIUS, SIZE, TRIGGER_STATE } from './style'
import { isSelectOption, type SelectItem, type SelectOption, type SingleSelectProps } from './types'
import { useSelectSearch } from './use-select-search'

/**
 * Chunk a flat item list into the runs Radix needs: a `groupLabel` opens a group that runs
 * until the next label or separator; loose options before any label stay ungrouped.
 */
type ItemChunk =
  | { kind: 'group'; label: string; items: SelectOption[] }
  | { kind: 'loose'; items: SelectOption[] }
  | { kind: 'separator'; items: SelectOption[] }

function groupItems(items: SelectItem[]): ItemChunk[] {
  const chunks: ItemChunk[] = []
  let current: ItemChunk | null = null

  for (const item of items) {
    if ('separator' in item) {
      chunks.push({ kind: 'separator', items: [] })
      current = null
      continue
    }
    if ('groupLabel' in item) {
      current = { kind: 'group', label: item.groupLabel, items: [] }
      chunks.push(current)
      continue
    }
    if (!current || current.kind === 'separator') {
      current = { kind: 'loose', items: [] }
      chunks.push(current)
    }
    current.items.push(item)
  }

  // A label with nothing under it is noise, not a heading.
  return chunks.filter((chunk) => chunk.kind === 'separator' || chunk.items.length > 0)
}

const s = {
  trigger: (tinted: boolean, readOnly: boolean) =>
    cn(
      'inline-flex items-center justify-between gap-2 w-full border outline-none transition-colors duration-fast cursor-pointer',
      tinted
        ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90'
        : 'bg-surface border-input hover:border-border-strong',
      'focus:border-primary data-[placeholder]:text-subtle-foreground',
      TRIGGER_STATE.disabled,
      readOnly && TRIGGER_STATE.readOnly
    ),
  caret: (tinted: boolean) => cn('shrink-0', tinted ? 'text-primary-foreground' : 'text-primary'),
  clear: (tinted: boolean) =>
    cn(
      'absolute end-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center cursor-pointer rounded-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
      tinted ? 'text-primary-foreground/70 hover:text-primary-foreground' : 'text-primary/60 hover:text-primary'
    ),
  // Popper mode doesn't bound the height, so cap it at the room Radix measured (or 20rem) and let the Viewport scroll.
  content:
    'z-popover min-w-[var(--radix-select-trigger-width)] max-h-[min(var(--radix-select-content-available-height),20rem)] bg-surface-raised border border-border rounded-lg shadow-overlay p-1 outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
  item: 'flex items-center gap-2 rounded-md cursor-pointer select-none outline-none transition-colors duration-fast data-[highlighted]:bg-muted data-[state=checked]:text-primary',
  separator: 'my-1 h-px bg-border',
  groupLabel: 'px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-subtle-foreground',
  empty: 'px-3 py-2 text-sm text-muted-foreground',
}

export function SelectSingle(props: SingleSelectProps) {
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
    clearable = false,
    disabled,
    readOnly = false,
    loading,
    className,
    container,
    value,
    defaultValue,
    onValueChange,
    onSearch,
    onLoadMore,
    selectedOption,
  } = props

  // Controlled whenever the parent passes the `value` key — `value={undefined}` means "cleared",
  // not "uncontrolled". Checking `value !== undefined` fell back to a stale internal pick.
  const controlled = 'value' in props
  const [internalValue, setInternalValue] = useState<string | undefined>(defaultValue)
  const current = controlled ? value : internalValue
  const { query, setQuery, filtered, remote, onListScroll } = useSelectSearch(items, { onSearch, onLoadMore })

  // On touch, tapping the trigger of an open select dismisses it on pointerdown and then the
  // trigger's click re-opens it — a close-and-reopen flicker. Swallow the open that follows a
  // trigger-tap dismissal so the tap just closes.
  const [open, setOpen] = useState(false)
  const tapClosedAt = useRef(0)
  function handleOpenChange(next: boolean) {
    if (next && readOnly) return
    if (next && Date.now() - tapClosedAt.current < 500) return
    setOpen(next)
  }

  const optionCount = items.filter(isSelectOption).length
  const showSearch = remote || search === true || (search === 'auto' && optionCount > searchThreshold)
  // With remote search the chosen option may have left `items`; its label comes from `selectedOption`.
  const known = items.some((item) => isSelectOption(item) && item.value === current)
  const keptLabel = !known && current && selectedOption?.value === current ? selectedOption.label : undefined

  function handleChange(next: string) {
    // Radix picks by typeahead on a closed, focused trigger — the list never opening isn't enough.
    if (readOnly) return
    if (!controlled) setInternalValue(next)
    onValueChange?.(next)
  }

  function handleClear(e: MouseEvent) {
    e.stopPropagation()
    e.preventDefault()
    setInternalValue(undefined)
    onValueChange?.(undefined)
  }

  // While a remote search runs, the select stays open and usable; the list says it is searching.
  const busy = loading && !remote
  const locked = readOnly || disabled || busy
  const showClear = clearable && !!current && !locked
  const tinted = tintWhenSelected && !!current

  return (
    <Radix.Root
      value={current ?? ''}
      onValueChange={handleChange}
      open={open}
      onOpenChange={handleOpenChange}
      disabled={disabled || busy}
    >
      <div className="relative">
        <Radix.Trigger
          aria-label={ariaLabel}
          id={id}
          aria-describedby={ariaDescribedBy}
          aria-readonly={readOnly || undefined}
          className={cn(
            s.trigger(tinted, readOnly),
            SIZE[size].trigger,
            RADIUS[radius],
            className,
            showClear && 'pe-8'
          )}
        >
          <Radix.Value placeholder={placeholder}>{keptLabel}</Radix.Value>
          {!showClear && !readOnly && (
            <Radix.Icon className={s.caret(tinted)}>
              <Icon icon={ArrowDropDown} size={SIZE[size].caret} className="pointer-coarse:size-7" />
            </Radix.Icon>
          )}
        </Radix.Trigger>
        {showClear && (
          <button
            type="button"
            aria-label={kitMessages().common.clear}
            onClick={handleClear}
            className={s.clear(tinted)}
          >
            <Icon icon={Close} size={SIZE[size].clear} />
          </button>
        )}
      </div>
      <Radix.Portal container={container}>
        <Radix.Content
          position="popper"
          sideOffset={4}
          collisionPadding={useSafeAreaPadding(EDGE_GAP)}
          className={s.content}
          onPointerDownOutside={(e) => {
            if (e.target instanceof Element && e.target.closest('[role="combobox"]')) tapClosedAt.current = Date.now()
          }}
        >
          {showSearch && <SelectSearch query={query} onQueryChange={setQuery} placeholder={searchPlaceholder} />}
          <Radix.Viewport onScroll={onListScroll}>
            {remote && loading && <div className={s.empty}>{kitMessages().select.searching}</div>}
            {filtered.length === 0 && !(remote && loading) && (
              <div className={s.empty}>{kitMessages().select.noResults}</div>
            )}
            {/* Keeps the chosen value a real item, so Radix still marks it chosen. */}
            {keptLabel !== undefined && current && (
              <Radix.Item value={current} className="hidden">
                <Radix.ItemText>{keptLabel}</Radix.ItemText>
              </Radix.Item>
            )}
            {/* Radix requires a Label to live inside a Group, so a `groupLabel` opens a
                group that runs until the next label or separator. Rendering the label on
                its own throws "`SelectLabel` must be used within `SelectGroup`". */}
            {groupItems(filtered).map((chunk, chunkIndex) => {
              const options = chunk.items.map((item) => (
                <Radix.Item
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled}
                  className={cn(s.item, SIZE[size].item)}
                >
                  {item.icon && <Icon icon={item.icon} size={SIZE[size].icon} />}
                  <Radix.ItemText>{item.label}</Radix.ItemText>
                </Radix.Item>
              ))

              if (chunk.kind === 'separator') return <Radix.Separator key={chunkIndex} className={s.separator} />
              if (chunk.kind === 'group')
                return (
                  <Radix.Group key={chunkIndex}>
                    <Radix.Label className={s.groupLabel}>{chunk.label}</Radix.Label>
                    {options}
                  </Radix.Group>
                )
              return <Fragment key={chunkIndex}>{options}</Fragment>
            })}
          </Radix.Viewport>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
