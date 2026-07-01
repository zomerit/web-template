import { type ReactNode } from 'react'
import { useTheme } from '@internal/contexts/ThemeContext'
import { TooltipProvider, Icon, IconButton } from '../../ui'
import type { NavItem } from '../types'
import { NavLink } from 'react-router-dom'
import { cn } from '@internal/lib'
import { LightMode, DarkMode, AccountCircle } from '@internal/ui/icons'
const s = {
  shell: 'flex h-screen w-full overflow-hidden',

  ribbon: {
    root: 'hidden md:flex flex-col w-20 shrink-0 bg-zinc-100 dark:bg-zinc-900 border-r border-zinc-200 dark:border-transparent',
    nav: 'flex flex-col items-center gap-0.5 flex-1 pt-2 px-0',
    link: (active: boolean) =>
      cn(
        'flex flex-col items-center gap-1.5 w-full py-4 transition-colors duration-200',
        active
          ? 'bg-zinc-200 dark:bg-white/9 text-zinc-900 dark:text-white'
          : 'text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white'
      ),
    linkLabel: 'text-[10px] font-medium leading-none',
    bottom: 'flex flex-col items-center gap-2 pb-4 shrink-0',
    actionBtn:
      'w-9 h-9 flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer',
  },

  body: {
    root: 'flex flex-col flex-1 min-w-0 w-full overflow-hidden',
    content: 'flex-1 h-full w-full overflow-hidden bg-white dark:bg-zinc-950',
  },

  bottomNav: {
    root: 'flex md:hidden fixed bottom-0 inset-x-0 h-16 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 z-40',
    inner: 'flex items-center h-full w-full',
    link: (active: boolean) =>
      cn(
        'flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors duration-200',
        active ? 'text-blue-500' : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
      ),
    linkLabel: 'text-[10px] font-medium leading-none',
    account:
      'flex flex-col items-center justify-center gap-1 flex-1 h-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors duration-200 cursor-pointer',
  },
}

interface RibbonLabels {
  switchToLight?: string
  switchToDark?: string
}

interface LayoutProps {
  navItems: NavItem[]
  userSlot?: ReactNode
  labels?: RibbonLabels
  children: ReactNode
}

export function Layout({ navItems, userSlot, labels = {}, children }: LayoutProps) {
  const { theme, toggle } = useTheme()
  const themeIcon = theme === 'dark' ? LightMode : DarkMode
  const themeLabel =
    theme === 'dark' ? (labels.switchToLight ?? 'Switch to light mode') : (labels.switchToDark ?? 'Switch to dark mode')

  return (
    <TooltipProvider delayDuration={300}>
      <div className={s.shell}>
        {/* Desktop: vertical ribbon */}
        <aside className={s.ribbon.root}>
          <nav className={s.ribbon.nav}>
            {navItems.map(({ icon, label, href }) => (
              <NavLink key={href} to={href} className={({ isActive }) => s.ribbon.link(isActive)}>
                <Icon icon={icon} size="xl" />
                <span className={s.ribbon.linkLabel}>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className={s.ribbon.bottom}>
            <IconButton
              onClick={toggle}
              aria-label={themeLabel}
              className={s.ribbon.actionBtn}
              icon={themeIcon}
              iconSize="sm"
            />
            {userSlot}
          </div>
        </aside>

        {/* Body: scrollable content */}
        <div className={s.body.root}>
          <main className={s.body.content}>{children}</main>
        </div>

        {/* Mobile: fixed bottom nav */}
        <nav className={s.bottomNav.root}>
          <div className={s.bottomNav.inner}>
            {navItems
              .filter((item) => !item.modifiers?.includes('desktop-only'))
              .map(({ icon, label, href }) => (
                <NavLink key={href} to={href} className={({ isActive }) => s.bottomNav.link(isActive)}>
                  <Icon icon={icon} size="xl" />
                  <span className={s.bottomNav.linkLabel}>{label}</span>
                </NavLink>
              ))}
            <div className={s.bottomNav.account}>
              <Icon icon={AccountCircle} size="xl" />
              <span className={s.bottomNav.linkLabel}>Account</span>
            </div>
          </div>
        </nav>
      </div>
    </TooltipProvider>
  )
}
