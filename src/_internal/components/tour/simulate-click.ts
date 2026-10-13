// RFC 0126 §7.2–7.3 — a real click on a tour's target, as a mouse would make it. A plain
// `element.click()` is not enough: a kit `DropdownMenu` opens on pointer down and a `PanelSet` tab
// switches on mouse down, so the whole sequence is dispatched.

export type ClickRefusal = 'no-click' | 'submit' | 'form'

/** Why a real click on this element is refused, or `null` when it may be clicked. */
export function clickRefusal(el: Element): ClickRefusal | null {
  if (el.closest('[data-tour-no-click]')) return 'no-click'
  // An untyped <button> reports `type === 'submit'`, but only submits inside a form, which the
  // next check covers: so read what was written, not the default.
  if (el.tagName === 'BUTTON' && el.getAttribute('type')?.toLowerCase() === 'submit') return 'submit'
  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'submit') return 'submit'
  if (el.closest('form')) return 'form'
  return null
}

/** Dispatch pointerdown → mousedown → pointerup → mouseup → click at the element's centre. */
export function simulateClick(el: Element): 'clicked' | 'refused' {
  if (clickRefusal(el)) return 'refused'

  const rect = el.getBoundingClientRect()
  const base = {
    bubbles: true,
    cancelable: true,
    composed: true,
    button: 0,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
  }
  // React listens by event type, so a MouseEvent named `pointerdown` reaches `onPointerDown` where
  // the environment (jsdom) has no PointerEvent.
  const Pointer = (window.PointerEvent ?? MouseEvent) as typeof MouseEvent
  const pointer = (type: string, buttons: number) =>
    new Pointer(type, { ...base, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true } as MouseEventInit)
  const mouse = (type: string, buttons: number) => new MouseEvent(type, { ...base, buttons })

  el.dispatchEvent(pointer('pointerdown', 1))
  el.dispatchEvent(mouse('mousedown', 1))
  el.dispatchEvent(pointer('pointerup', 0))
  el.dispatchEvent(mouse('mouseup', 0))
  el.dispatchEvent(mouse('click', 0))
  return 'clicked'
}
