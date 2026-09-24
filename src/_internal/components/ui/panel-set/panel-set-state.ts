import type { PanelDef } from './types'

/**
 * Ids the user may move to, in panel order. Linear: stop after the first step that is neither
 * passed nor `complete`. Disabled panels are skipped, never counted as blocking.
 */
export function reachableIds(panels: PanelDef[], passed: readonly string[], linear: boolean): string[] {
  const ids: string[] = []
  for (const panel of panels) {
    if (panel.disabled) continue
    ids.push(panel.id)
    if (linear && !passed.includes(panel.id) && panel.status !== 'complete') break
  }
  return ids
}

/** Which panel is active, and whether that came from a request rather than the fallback (RFC 0098 §4.2). */
export function resolveActive(args: {
  panels: PanelDef[]
  requested: string | null
  defaultValue: string | undefined
  reachable: readonly string[]
  linear: boolean
}): { active: string | null; explicit: boolean } {
  const { panels, requested, defaultValue, reachable, linear } = args
  if (requested !== null && reachable.includes(requested)) return { active: requested, explicit: true }
  // A link past where the user has got to: land on the first unfinished step (the last reachable).
  if (linear && requested !== null && panels.some((p) => p.id === requested && !p.disabled)) {
    const last = reachable.at(-1)
    if (last) return { active: last, explicit: true }
  }
  if (defaultValue !== undefined && reachable.includes(defaultValue)) return { active: defaultValue, explicit: false }
  return { active: reachable[0] ?? null, explicit: false }
}

/** The next enabled panel after `id`, or null at the end. */
export function stepAfter(panels: PanelDef[], id: string): string | null {
  const at = panels.findIndex((p) => p.id === id)
  if (at < 0) return null
  return panels.slice(at + 1).find((p) => !p.disabled)?.id ?? null
}

/** The previous enabled panel before `id`, or null at the start. */
export function stepBefore(panels: PanelDef[], id: string): string | null {
  const at = panels.findIndex((p) => p.id === id)
  if (at < 0) return null
  return (
    panels
      .slice(0, at)
      .reverse()
      .find((p) => !p.disabled)?.id ?? null
  )
}
