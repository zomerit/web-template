import { IconButton, Separator, Tooltip, TooltipProvider } from '../../ui'
import { useTheme } from '@internal/contexts/ThemeContext'
import { type ReactNode } from 'react'
import { DarkMode, LightMode, Notifications } from '@internal/ui/icons'
const s = {
  root: 'h-14 flex items-center px-5 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shrink-0 gap-4',
  search: {
    wrap: 'flex-1 max-w-sm',
    input:
      'w-full h-[34px] px-3 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-[13px] text-zinc-900 dark:text-zinc-100 outline-none focus:border-blue-500 transition-colors duration-200',
  },
  actions: {
    root: 'flex items-center gap-3 ml-auto',
    iconBtn:
      'w-[34px] h-[34px] flex items-center justify-center rounded-lg text-base hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer',
    themeBtn:
      'w-[34px] h-[34px] flex items-center justify-center rounded-lg text-base text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors duration-200 cursor-pointer',
    separator: 'h-5 w-px bg-zinc-200 dark:bg-zinc-700',
  },
}

interface AppBarLabels {
  searchPlaceholder?: string
  searchLabel?: string
  notifications?: string
  lightMode?: string
  darkMode?: string
  switchToLight?: string
  switchToDark?: string
}

interface AppBarProps {
  userSlot: ReactNode
  labels?: AppBarLabels
}

export function AppBar({ userSlot, labels = {} }: AppBarProps) {
  const { theme, toggle } = useTheme()
  const {
    searchPlaceholder = 'Search…',
    searchLabel = 'Search',
    notifications = 'Notifications',
    lightMode = 'Light mode',
    darkMode = 'Dark mode',
    switchToLight = 'Switch to light mode',
    switchToDark = 'Switch to dark mode',
  } = labels

  return (
    <TooltipProvider delayDuration={300}>
      <header className={s.root}>
        <div className={s.search.wrap}>
          <input className={s.search.input} type="search" placeholder={searchPlaceholder} aria-label={searchLabel} />
        </div>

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

          <Separator orientation="vertical" className={s.actions.separator} />

          {userSlot}
        </div>
      </header>
    </TooltipProvider>
  )
}
