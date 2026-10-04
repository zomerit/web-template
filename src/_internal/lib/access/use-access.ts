import { useEffect, useSyncExternalStore } from 'react'
import { checkAccess, ensureAccess, getAccessSnapshot, subscribeAccess } from './access-store'

/**
 * What the signed-in user may do, for hiding UI the api would refuse anyway (RFC 0112 §10):
 * `can('edit', 'report/42')`. The api decides — this is cosmetic. Until `ready`, `can` answers
 * `false`, so nothing flashes that is then taken away.
 */
export function useAccess(): { can: (action: string, resource: string) => boolean; roles: string[]; ready: boolean } {
  const snapshot = useSyncExternalStore(subscribeAccess, getAccessSnapshot)
  useEffect(() => ensureAccess(), [])
  return { can: checkAccess, roles: snapshot.roles, ready: snapshot.ready }
}
