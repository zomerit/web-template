import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type TextScale = 'compact' | 'default' | 'large' | 'x-large'

const FACTORS: Record<TextScale, number> = {
  compact: 0.9,
  default: 1,
  large: 1.15,
  'x-large': 1.3,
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
    const stored = localStorage.getItem('text-scale')
    if (stored && stored in FACTORS) return stored as TextScale
    return 'default'
  })

  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', String(FACTORS[scale]))
    localStorage.setItem('text-scale', scale)
  }, [scale])

  return <TextScaleContext.Provider value={{ scale, setScale: setScaleState }}>{children}</TextScaleContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its provider
export const useTextScale = () => useContext(TextScaleContext)
