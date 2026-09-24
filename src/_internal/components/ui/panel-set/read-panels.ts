import { Children, Fragment, isValidElement } from 'react'
import type { ReactNode } from 'react'
import { Panel } from './Panel'
import type { PanelDef, PanelProps } from './types'

function warn(message: string) {
  if (import.meta.env.DEV) console.warn(`<PanelSet>: ${message}`)
}

function typeName(type: unknown): string {
  if (typeof type === 'string') return type
  if (typeof type === 'function') return (type as { displayName?: string; name?: string }).displayName ?? type.name
  return 'unknown'
}

/** The set's visible panels in order: arrays and fragments flattened, `false`/`null` skipped, `hidden` dropped. */
export function readPanels(children: ReactNode): PanelDef[] {
  const out: PanelDef[] = []
  const seen = new Set<string>()

  const walk = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (typeof child === 'string') {
        if (child.trim()) warn(`text children are ignored ("${child.trim().slice(0, 20)}")`)
        return
      }
      if (!isValidElement(child)) return
      if (child.type === Fragment) {
        walk((child.props as { children?: ReactNode }).children)
        return
      }
      if (child.type !== Panel) {
        warn(`<${typeName(child.type)}> is not a <Panel> and is ignored`)
        return
      }
      const { hidden, children: body, ...rest } = child.props as PanelProps
      if (seen.has(rest.id)) {
        warn(`duplicate panel id "${rest.id}" — the first one wins`)
        return
      }
      seen.add(rest.id)
      if (hidden) return
      out.push({ ...rest, body, index: out.length })
    })
  }

  walk(children)
  return out
}
