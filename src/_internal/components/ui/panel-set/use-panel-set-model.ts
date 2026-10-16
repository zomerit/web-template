import { useEffect, useRef, useState } from 'react'
import { haptic } from '@internal/lib'
import { reachableIds, resolveActive, stepAfter, stepBefore } from './panel-set-state'
import type { PanelChangeVia, PanelDef, PanelSetModel, PanelViewOptions } from './types'

/** Where the requested panel lives when the set does not own it: the URL (`syncUrl`). */
export type Binding = {
  requested: string | null
  request: (id: string | null, via: PanelChangeVia) => void
}

/** Builds the one model every view draws (RFC 0098 §4). */
export function usePanelSetModel(args: {
  panels: PanelDef[]
  binding: Binding | null
  value: string | null | undefined
  defaultValue: string | undefined
  onValueChange: ((id: string | null) => void) | undefined
  linear: boolean
  multipleOpen: boolean
  wizard: PanelViewOptions['wizard']
  accordion: PanelViewOptions['accordion']
}): PanelSetModel {
  const { panels, binding, value, defaultValue, onValueChange, linear, multipleOpen, wizard, accordion } = args
  const [internal, setInternal] = useState<string | null>(null)
  const [passed, setPassed] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [openState, setOpenState] = useState<string[] | null>(null)

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const controlled = binding === null && value !== undefined
  const requested = binding ? binding.requested : controlled ? (value ?? null) : internal

  function request(id: string | null, via: PanelChangeVia) {
    if (binding) binding.request(id, via)
    else if (!controlled) setInternal(id)
  }

  const reachable = reachableIds(panels, passed, linear)
  const { active, explicit } = resolveActive({ panels, requested, defaultValue, reachable, linear })
  const openControlled = accordion?.open !== undefined
  const open = accordion?.open ?? openState ?? (explicit && active ? [active] : [])

  function writeOpen(ids: string[]) {
    if (!openControlled) setOpenState(ids)
    accordion?.onOpenChange?.(ids)
  }

  function setActive(id: string, via: PanelChangeVia = 'user') {
    if (!reachable.includes(id)) return
    if (id !== requested) {
      // RFC 0135 §6.2 — a tap that changes the panel, never one the code makes.
      if (via === 'user' && requested !== null) haptic('selection')
      request(id, via)
      onValueChange?.(id)
    }
    if ((openControlled || openState !== null) && !open.includes(id)) writeOpen(multipleOpen ? [...open, id] : [id])
  }

  function setOpen(ids: string[]) {
    writeOpen(ids)
    const opened = ids.find((id) => !open.includes(id))
    if (opened && reachable.includes(opened) && opened !== requested) {
      request(opened, 'user')
      onValueChange?.(opened)
    }
  }

  function clear() {
    request(null, 'user')
    onValueChange?.(null)
  }

  function back() {
    if (!active) return
    const before = stepBefore(panels, active)
    if (before) setActive(before)
  }

  async function next() {
    const id = active
    if (!id || busy) return
    if (panels.find((p) => p.id === id)?.canAdvance === false) return
    setBusy(true)
    try {
      if ((await wizard?.onNext?.(id)) === false) return
    } catch (error) {
      // Stays on the step; the app shows its own message.
      if (import.meta.env.DEV) console.error(error)
      return
    } finally {
      if (mounted.current) setBusy(false)
    }
    if (!mounted.current) return
    setPassed((list) => (list.includes(id) ? list : [...list, id]))
    const after = stepAfter(panels, id)
    if (after) {
      // Not setActive: `reachable` is stale until the render that sees the new `passed`.
      request(after, 'user')
      onValueChange?.(after)
      return
    }
    setBusy(true)
    try {
      await wizard?.onComplete?.()
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  return {
    panels,
    active,
    explicit,
    open,
    passed,
    busy,
    setActive,
    setOpen,
    clear,
    isReachable: (id) => reachable.includes(id),
    next,
    back,
  }
}
