import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { syncThemeColorMeta } from '../lib/status-bar-color'

type Theme = 'light' | 'dark'

interface ThemeContextValue {
  theme: Theme
  toggle: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  toggle: () => {},
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    let stored: string | null = null
    try {
      stored = localStorage.getItem('theme')
    } catch {
      // storage blocked — fall back to the system preference
    }
    if (stored === 'dark' || stored === 'light') return stored
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    // The status-bar fill is a themed token, so the system status bar has to follow the class
    // above — the manifest's theme_color is fixed at install time and would stay on the mode the
    // app happened to be installed in.
    syncThemeColorMeta()
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // storage blocked — the theme still applies for this visit
    }
  }, [theme])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its provider
export const useTheme = () => useContext(ThemeContext)
