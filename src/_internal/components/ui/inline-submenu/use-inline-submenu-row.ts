import { useContext, type ComponentPropsWithoutRef, type KeyboardEvent, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { useDirection } from '@internal/lib'
import { InlineSubmenuContext } from './InlineSubmenuContext'

/**
 * What makes a plain menu item the row of an `InlineSubmenu`; null in a submenu that opens beside
 * its menu. A tap opens and closes it. The keys are those of any submenu: Enter, Space and the arrow
 * pointing forward go to the first choice, the arrow pointing back closes it.
 */
export function useInlineSubmenuRow({
  onSelect: _domSelect,
  ...props
}: ComponentPropsWithoutRef<'div'> & { disabled?: boolean }) {
  const submenu = useContext(InlineSubmenuContext)
  const rtl = useDirection() === 'rtl'
  if (!submenu) return null
  const { open, setOpen, rowId, rowRef, choicesId, choicesRef } = submenu

  const goToChoices = () => {
    flushSync(() => setOpen(true))
    choicesRef.current?.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')?.focus()
  }

  const rowProps = {
    id: rowId,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': open,
    'aria-controls': open ? choicesId : undefined,
    'data-state': open ? 'open' : 'closed',
    ...props,
    ref: rowRef,
    onClick: (event: MouseEvent<HTMLDivElement>) => {
      props.onClick?.(event)
      if (props.disabled || event.defaultPrevented) return
      // Radix takes a click on an item for a choice, and would close the menu.
      event.preventDefault()
      event.currentTarget.focus()
      // Enter, Space and a screen reader click without a press: `detail`, the number of presses, is 0.
      if (event.detail === 0 && !open) goToChoices()
      else setOpen(!open)
    },
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      props.onKeyDown?.(event)
      if (props.disabled || event.defaultPrevented) return
      if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
        event.preventDefault()
        goToChoices()
      } else if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') && open) {
        event.preventDefault()
        setOpen(false)
      }
    },
  }
  return { open, rowProps }
}
