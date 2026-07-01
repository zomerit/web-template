import type { NavItem } from '../types'

export type NavItemGroup = {
  label?: string
  items: NavItem[]
}

export function groupNavItems(items: NavItem[]): NavItemGroup[] {
  const groups: NavItemGroup[] = []

  for (const item of items) {
    const label = item.group
    let group = groups.find((entry) => entry.label === label)

    if (!group) {
      group = { label, items: [] }
      groups.push(group)
    }

    group.items.push(item)
  }

  return groups
}
