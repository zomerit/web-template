import { useSearchParams } from 'react-router-dom'
import type { Binding } from './use-panel-set-model'

/**
 * Binds the requested panel to a search param (RFC 0098 §7). Only this set's param is touched;
 * scroll-driven changes always replace, never push.
 */
export function useUrlPanel(param: string, history: 'replace' | 'push'): Binding {
  const [params, setParams] = useSearchParams()
  const requested = params.get(param)
  return {
    requested,
    request(id, via) {
      if (id === requested) return // the scroll-spy calls this often
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (id === null) next.delete(param)
          else next.set(param, id)
          return next
        },
        { replace: via === 'scroll' || history === 'replace', preventScrollReset: true }
      )
    },
  }
}
