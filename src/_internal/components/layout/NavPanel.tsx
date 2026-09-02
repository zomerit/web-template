import { cn } from '@internal/lib'
import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { ScrollArea } from '../ui/ScrollArea'
import { Tooltip, TooltipProvider } from '../ui/Tooltip'
import type { NavItem } from './types'

const EXPANDED_WIDTH = 220
const COLLAPSED_WIDTH = 56

const s = {
  root: cn(
    'hidden md:flex flex-col shrink-0 h-full overflow-hidden transition-all duration-200',
    'bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800'
  ),
  nav: {
    root: 'flex flex-col gap-0.5 px-2 py-1',
    link: (active: boolean) =>
      cn(
        'flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors duration-150 min-w-0',
        active
          ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400'
          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
      ),
    label: 'text-[13px] font-medium truncate',
    groupLabel: (collapsed: boolean) =>
      cn(
        'px-2.5 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500 select-none truncate',
        collapsed && 'opacity-0'
      ),
  },
  toggle:
    'shrink-0 h-10 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer text-base',
  bottom: 'shrink-0',
  tooltip: 'bg-zinc-800 dark:bg-zinc-800',
}

function NavLinkItem({ icon, label, href, collapsed }: NavItem & { collapsed: boolean }) {
  const link = (
    <NavLink to={href} end className={({ isActive }) => s.nav.link(isActive)}>
      <Icon icon={icon} size="md" className="shrink-0" />
      {!collapsed && <span className={s.nav.label}>{label}</span>}
    </NavLink>
  )

  if (collapsed) {
    return (
      <Tooltip content={label} side="right" sideOffset={8} contentClassName={s.tooltip}>
        {link}
      </Tooltip>
    )
  }

  return link
}

type NavSection = { label: string | null; items: NavItem[] }

function groupNavItems(items: NavItem[]): NavSection[] {
  const sections: NavSection[] = []
  const groupIndex = new Map<string, NavSection>()

  for (const item of items) {
    if (!item.group) {
      let top = sections.find((s) => s.label === null)
      if (!top) {
        top = { label: null, items: [] }
        sections.push(top)
      }
      top.items.push(item)
    } else {
      let section = groupIndex.get(item.group)
      if (!section) {
        section = { label: item.group, items: [] }
        groupIndex.set(item.group, section)
        sections.push(section)
      }
      section.items.push(item)
    }
  }

  return sections
}

interface NavPanelProps {
  navItems?: NavItem[]
  userSlot?: ReactNode
  brandSlot?: ReactNode
}

export function NavPanel({ navItems, userSlot, brandSlot }: NavPanelProps) {
  const [collapsed, setCollapsed] = useState(false)

  const sections = navItems && navItems.length > 0 ? groupNavItems(navItems) : []

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={s.root}
        style={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH, transition: 'width 200ms ease' }}
        data-component="NavPanel"
      >
        {brandSlot && <div style={{ overflow: 'hidden', transition: 'width 200ms ease' }}>{brandSlot}</div>}

        {sections.length > 0 && (
          <ScrollArea className="flex-1 overflow-hidden">
            <nav className={s.nav.root} aria-label="Primary">
              {sections.map((section) => (
                <div key={section.label ?? '__top__'}>
                  {section.label && <div className={s.nav.groupLabel(collapsed)}>{section.label}</div>}
                  {section.items.map((item) => (
                    <NavLinkItem key={item.href} {...item} collapsed={collapsed} />
                  ))}
                </div>
              ))}
            </nav>
          </ScrollArea>
        )}

        {userSlot && <div className={s.bottom}>{userSlot}</div>}

        <Button
          unstyled
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          className={s.toggle}
        >
          {collapsed ? '›' : '‹'}
        </Button>
      </aside>
    </TooltipProvider>
  )
}
