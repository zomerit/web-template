import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { syncThemeColorMeta } from '../lib/status-bar-color'

type Theme = 'light' | 'dark'

/** What the user picked in the menu: a fixed theme, or `system` to follow the OS setting live. */
export type ThemePreference = Theme | 'system'

/**
 * `more` is the high-contrast theme — the WCAG AAA (7:1) alternate version of the AA default,
 * applied as `data-contrast="more"` on <html> (themes/light.css, themes/dark.css).
 */
export type Contrast = 'normal' | 'more'

interface ThemeContextValue {
  /** The theme in effect — `preference` resolved against the OS setting. */
  theme: Theme
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
  toggle: () => void
  contrast: Contrast
  toggleContrast: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  preference: 'system',
  setPreference: () => {},
  toggle: () => {},
  contrast: 'normal',
  toggleContrast: () => {},
})

const CONTRAST_QUERY = '(prefers-contrast: more)'
const DARK_QUERY = '(prefers-color-scheme: dark)'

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

function systemTheme(): Theme {
  return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light'
}

function systemContrast(): Contrast {
  return window.matchMedia?.(CONTRAST_QUERY).matches ? 'more' : 'normal'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    const stored = readStored('theme')
    return stored === 'dark' || stored === 'light' ? stored : 'system'
  })
  const [osTheme, setOsTheme] = useState<Theme>(systemTheme)
  const theme = preference === 'system' ? osTheme : preference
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
  }, [theme])

  useEffect(() => {
    const media = window.matchMedia?.(DARK_QUERY)
    if (!media) return
    const onChange = () => setOsTheme(systemTheme())
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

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

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next)
    writeStored('theme', next)
  }

  const toggle = () => setPreference(theme === 'dark' ? 'light' : 'dark')

  const toggleContrast = () => {
    const next: Contrast = contrast === 'more' ? 'normal' : 'more'
    setChosenContrast(next)
    writeStored('contrast', next)
  }

  return (
    <ThemeContext.Provider value={{ theme, preference, setPreference, toggle, contrast, toggleContrast }}>
      {children}
    </ThemeContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its provider
export const useTheme = () => useContext(ThemeContext)
