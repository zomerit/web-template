import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type TextScale = 'compact' | 'default' | 'large' | 'x-large'

const FACTORS: Record<TextScale, number> = {
  compact: 0.9,
  default: 1,
  large: 1.15,
  'x-large': 1.3,
}

/** iOS body text at the default Text Size setting. */
const APPLE_BODY_DEFAULT_PX = 17
/** The largest accessibility sizes (~3×) break fixed app chrome; follow the setting up to here. */
const SYSTEM_FACTOR_MIN = 0.8
const SYSTEM_FACTOR_MAX = 1.6

/**
 * The phone's own text size setting, as a factor of its default.
 *
 * iOS (Safari and Chrome — both WebKit) exposes it only through the `-apple-system-body` font, so
 * probe that and compare with its 17px default. Touch devices only: on macOS the same keyword is
 * the 13px desktop body size, not a user preference. Android Chrome applies the system font scale
 * itself, so there is nothing to add there.
 */
// eslint-disable-next-line react-refresh/only-export-components -- pure reader colocated with its provider
export function readSystemTextFactor(): number {
  if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) return 1
  if (!window.CSS?.supports?.('font', '-apple-system-body')) return 1

  const probe = document.createElement('span')
  probe.style.cssText = 'font: -apple-system-body; position: absolute; visibility: hidden; pointer-events: none'
  document.body.appendChild(probe)
  const px = parseFloat(getComputedStyle(probe).fontSize)
  probe.remove()

  if (!px) return 1
  return Math.min(SYSTEM_FACTOR_MAX, Math.max(SYSTEM_FACTOR_MIN, px / APPLE_BODY_DEFAULT_PX))
}

interface TextScaleContextValue {
  scale: TextScale
  setScale: (s: TextScale) => void
}

const TextScaleContext = createContext<TextScaleContextValue>({
  scale: 'default',
  setScale: () => {},
})

export function TextScaleProvider({ children }: { children: ReactNode }) {
  const [scale, setScaleState] = useState<TextScale>(() => {
    let stored: string | null = null
    try {
      stored = localStorage.getItem('text-scale')
    } catch {
      // storage blocked — use the default scale
    }
    if (stored && stored in FACTORS) return stored as TextScale
    return 'default'
  })
  const [systemFactor, setSystemFactor] = useState(readSystemTextFactor)

  // The user changes Text Size in Settings while the app is in the background — re-read on return.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setSystemFactor(readSystemTextFactor())
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', String(FACTORS[scale] * systemFactor))
    try {
      localStorage.setItem('text-scale', scale)
    } catch {
      // storage blocked — the scale still applies for this visit
    }
  }, [scale, systemFactor])

  return <TextScaleContext.Provider value={{ scale, setScale: setScaleState }}>{children}</TextScaleContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its provider
export const useTextScale = () => useContext(TextScaleContext)
