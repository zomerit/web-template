import type { NavItem } from '../types'

export type NavPartition = {
  bar: NavItem[] // compact bottom bar (≤ primaryNavCount)
  overflow: NavItem[] // folded into the account menu
  all: NavItem[] // everything for the leading drawer (minus desktop-only)
}

export function partitionNav(navItems: NavItem[], primaryNavCount: number): NavPartition {
  const visible = navItems.filter((i) => !i.modifiers?.includes('desktop-only'))
  const pinned = visible.filter((i) => i.modifiers?.includes('primary'))
  const forcedOverflow = visible.filter((i) => i.modifiers?.includes('overflow'))
  const rest = visible.filter((i) => !i.modifiers?.includes('primary') && !i.modifiers?.includes('overflow'))

  // Bar = pinned first, then fill from `rest` up to the cap.
  const bar = [...pinned, ...rest].slice(0, primaryNavCount)
  const barHrefs = new Set(bar.map((i) => i.href))
  const overflow = visible
    .filter((i) => !barHrefs.has(i.href))
    .filter((i, idx, arr) => arr.findIndex((x) => x.href === i.href) === idx)

  // ensure forcedOverflow never lands on the bar:
  return { bar: bar.filter((i) => !forcedOverflow.some((f) => f.href === i.href)), overflow, all: visible }
}
