import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { syncThemeColorMeta } from '../lib/status-bar-color'

type Theme = 'light' | 'dark'

/**
 * `more` is the high-contrast theme — the WCAG AAA (7:1) alternate version of the AA default,
 * applied as `data-contrast="more"` on <html> (themes/light.css, themes/dark.css).
 */
export type Contrast = 'normal' | 'more'

interface ThemeContextValue {
  theme: Theme
  toggle: () => void
  contrast: Contrast
  toggleContrast: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  toggle: () => {},
  contrast: 'normal',
  toggleContrast: () => {},
})

const CONTRAST_QUERY = '(prefers-contrast: more)'

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null // storage blocked — fall back to the system preference
  }
}

function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage blocked — the preference still applies for this visit
  }
}

function systemContrast(): Contrast {
  return window.matchMedia?.(CONTRAST_QUERY).matches ? 'more' : 'normal'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = readStored('theme')
    if (stored === 'dark' || stored === 'light') return stored
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  // Unset until the user picks one in the menu: until then the OS setting decides, live.
  const [chosenContrast, setChosenContrast] = useState<Contrast | null>(() => {
    const stored = readStored('contrast')
    return stored === 'more' || stored === 'normal' ? stored : null
  })
  const [osContrast, setOsContrast] = useState<Contrast>(systemContrast)
  const contrast = chosenContrast ?? osContrast

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    // The status-bar fill is a themed token, so the system status bar has to follow the class
    // above — the manifest's theme_color is fixed at install time and would stay on the mode the
    // app happened to be installed in.
    syncThemeColorMeta()
    writeStored('theme', theme)
  }, [theme])

  useEffect(() => {
    const media = window.matchMedia?.(CONTRAST_QUERY)
    if (!media) return
    const onChange = () => setOsContrast(systemContrast())
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.contrast = contrast
    syncThemeColorMeta()
  }, [contrast])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  const toggleContrast = () => {
    const next: Contrast = contrast === 'more' ? 'normal' : 'more'
    setChosenContrast(next)
    writeStored('contrast', next)
  }

  return <ThemeContext.Provider value={{ theme, toggle, contrast, toggleContrast }}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its provider
export const useTheme = () => useContext(ThemeContext)
