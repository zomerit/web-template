import { cn } from '@internal/lib'
import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Icon } from '../../ui/Icon'
import { NavMenu, NavMenuItem, NavMenuLink, NavMenuList } from '../../ui/NavMenu'
import { ScrollArea } from '../../ui/ScrollArea'
import { Tooltip, TooltipProvider } from '../../ui/Tooltip'
import type { NavItem } from '../types'
import { Button } from '../../ui/Button'

const GREEN = {
  bg: 'bg-[#1d5c2a]',
  activeBg: 'bg-[#2e7d3a]',
  hoverBg: 'hover:bg-[#266332]',
}

const s = {
  root: (collapsed: boolean) =>
    cn(
      GREEN.bg,
      'flex flex-col shrink-0 overflow-hidden transition-all duration-200',
      collapsed ? 'w-[72px]' : 'w-[88px]'
    ),
  nav: {
    root: 'p-2',
    list: 'flex flex-col gap-0.5 list-none',
    link: (isActive: boolean) =>
      cn(
        'flex flex-col items-center gap-1 px-1 py-2.5 rounded-xl transition-colors duration-200 w-full',
        isActive ? `${GREEN.activeBg} text-white` : `text-white/70 ${GREEN.hoverBg} hover:text-white`
      ),
    label: 'text-[10px] font-medium leading-none text-center',
  },
  scroll: {
    root: 'flex-1 overflow-hidden',
    thumb: 'bg-white/20',
  },
  toggle:
    'h-10 flex items-center justify-center text-white/40 hover:text-white text-xl border-t border-white/10 transition-colors duration-200 shrink-0 cursor-pointer',
  tooltip: 'bg-zinc-800 dark:bg-zinc-800',
}

interface NavItemElProps extends NavItem {
  collapsed: boolean
}

function NavItemEl({ icon, label, href, collapsed }: NavItemElProps) {
  const link = (
    <NavMenuLink asChild>
      <NavLink to={href} end className={({ isActive }) => s.nav.link(isActive)}>
        <Icon icon={icon} size="lg" />
        {!collapsed && <span className={s.nav.label}>{label}</span>}
      </NavLink>
    </NavMenuLink>
  )

  if (!collapsed) return <NavMenuItem>{link}</NavMenuItem>

  return (
    <NavMenuItem>
      <Tooltip content={label} side="right" sideOffset={8} contentClassName={s.tooltip}>
        {link}
      </Tooltip>
    </NavMenuItem>
  )
}

interface SidebarProps {
  navItems: NavItem[]
  brand: (collapsed: boolean) => ReactNode
  expandLabel?: string
  collapseLabel?: string
}

export function Sidebar({
  navItems,
  brand,
  expandLabel = 'Expand sidebar',
  collapseLabel = 'Collapse sidebar',
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <TooltipProvider delayDuration={200}>
      <aside className={s.root(collapsed)}>
        {brand(collapsed)}

        <ScrollArea className={s.scroll.root} thumbClassName={s.scroll.thumb}>
          <NavMenu orientation="vertical" className={s.nav.root}>
            <NavMenuList className={s.nav.list}>
              {navItems.map((item) => (
                <NavItemEl key={item.href} {...item} collapsed={collapsed} />
              ))}
            </NavMenuList>
          </NavMenu>
        </ScrollArea>

        <Button
          unstyled
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? expandLabel : collapseLabel}
          className={s.toggle}
        >
          {collapsed ? '›' : '‹'}
        </Button>
      </aside>
    </TooltipProvider>
  )
}
