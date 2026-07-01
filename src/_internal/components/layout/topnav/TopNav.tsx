import { type ReactNode } from 'react'
import { useTheme } from '@internal/contexts/ThemeContext'
import { TooltipProvider, Tooltip, Separator, Icon, IconButton } from '../../ui'
import type { NavItem } from '../types'
import { NavLink } from 'react-router-dom'
import { cn } from '@internal/lib'
import { LightMode, DarkMode, Notifications } from '@internal/ui/icons'
const s = {
  root: 'h-14 flex items-center px-4 gap-2 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shrink-0',
  brand: 'shrink-0 mr-2',
  divider: 'h-5 w-px bg-zinc-200 dark:bg-zinc-700 shrink-0',
  nav: {
    root: 'flex items-center gap-0.5 flex-1 overflow-x-auto',
    link: (isActive: boolean) =>
      cn(
        'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13.5px] transition-colors duration-200 whitespace-nowrap',
        isActive
          ? 'bg-blue-500 text-white'
          : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white'
      ),
    icon: 'shrink-0',
  },
  actions: {
    root: 'flex items-center gap-2 ml-auto shrink-0',
    iconBtn:
      'w-[34px] h-[34px] flex items-center justify-center rounded-lg text-base hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer',
    themeBtn:
      'w-[34px] h-[34px] flex items-center justify-center rounded-lg text-base text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer',
    separator: 'h-5 w-px bg-zinc-200 dark:bg-zinc-700',
  },
}

interface TopNavLabels {
  notifications?: string
  lightMode?: string
  darkMode?: string
  switchToLight?: string
  switchToDark?: string
}

interface TopNavProps {
  navItems: NavItem[]
  brand: ReactNode
  userSlot?: ReactNode
  labels?: TopNavLabels
}

export function TopNav({ navItems, brand, userSlot, labels = {} }: TopNavProps) {
  const { theme, toggle } = useTheme()
  const {
    notifications = 'Notifications',
    lightMode = 'Light mode',
    darkMode = 'Dark mode',
    switchToLight = 'Switch to light mode',
    switchToDark = 'Switch to dark mode',
  } = labels

  return (
    <TooltipProvider delayDuration={300}>
      <header className={s.root}>
        <div className={s.brand}>{brand}</div>

        <div className={s.divider} aria-hidden />

        <nav className={s.nav.root}>
          {navItems.map(({ icon, label, href }) => (
            <NavLink key={href} to={href} className={({ isActive }) => s.nav.link(isActive)}>
              <Icon icon={icon} size="sm" className={s.nav.icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={s.actions.root}>
          <Tooltip content={theme === 'dark' ? lightMode : darkMode}>
            <IconButton
              onClick={toggle}
              aria-label={theme === 'dark' ? switchToLight : switchToDark}
              className={s.actions.themeBtn}
              icon={theme === 'dark' ? LightMode : DarkMode}
              iconSize="sm"
            />
          </Tooltip>

          <Tooltip content={notifications}>
            <IconButton aria-label={notifications} className={s.actions.iconBtn} icon={Notifications} iconSize="sm" />
          </Tooltip>

          {userSlot && (
            <>
              <Separator orientation="vertical" className={s.actions.separator} />
              {userSlot}
            </>
          )}
        </div>
      </header>
    </TooltipProvider>
  )
}
