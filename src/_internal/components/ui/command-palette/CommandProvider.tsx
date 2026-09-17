import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Command } from './types'

interface CommandContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  commands: Command[]
  register: (id: string, commands: Command[]) => void
  unregister: (id: string) => void
}

const CommandContext = createContext<CommandContextValue | null>(null)

let nextRegistrationId = 0

interface CommandProviderProps {
  /** Static app-level commands (navigation, global actions). */
  commands?: Command[]
  children: ReactNode
}

export function CommandProvider({ commands: staticCommands = [], children }: CommandProviderProps) {
  const [open, setOpen] = useState(false)
  const [contextual, setContextual] = useState<Record<string, Command[]>>({})

  const commands = [...staticCommands, ...Object.values(contextual).flat()]

  function register(id: string, next: Command[]) {
    setContextual((prev) => ({ ...prev, [id]: next }))
  }

  function unregister(id: string) {
    setContextual((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)))
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      setOpen((o) => !o)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <CommandContext.Provider value={{ open, setOpen, commands, register, unregister }}>
      {children}
    </CommandContext.Provider>
  )
}

function useCommandContext(): CommandContextValue {
  const ctx = useContext(CommandContext)
  if (!ctx) throw new Error('CommandPalette hooks must be used within a CommandProvider')
  return ctx
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its CommandProvider
export function useCommandPalette(): { open: boolean; setOpen: (open: boolean) => void } {
  const { open, setOpen } = useCommandContext()
  return { open, setOpen }
}

/**
 * Registers contextual commands while the calling component is mounted.
 *
 * Callers typically build `commands` as a fresh array literal every render (mapping
 * over live data, closing over current state) — depending on that array's identity
 * would re-run the effect, and therefore call `register`, on every render, which
 * triggers a provider re-render and loops. Instead this depends on a content
 * signature (ids/labels/hints/disabled/group), so it only re-registers when what's
 * actually shown or clickable changes. The registered `action`s call through to the latest
 * render's, so an action that closes over state never runs with a stale copy of it.
 */
// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its CommandProvider
export function useCommands(commands: Command[]): void {
  const { register, unregister } = useCommandContext()
  const [id] = useState(() => `cmd-${nextRegistrationId++}`)
  const signature = JSON.stringify(commands.map((c) => [c.id, c.label, c.group ?? '', c.hint ?? '', !!c.disabled]))
  const latest = useRef(commands)

  useEffect(() => {
    latest.current = commands
  })

  useEffect(() => {
    register(
      id,
      commands.map((command) => ({
        ...command,
        action: () => latest.current.find((c) => c.id === command.id)?.action(),
      }))
    )
    return () => unregister(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its CommandProvider
export function useAllCommands(): Command[] {
  return useCommandContext().commands
}
