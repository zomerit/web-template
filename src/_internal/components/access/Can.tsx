import { useAccess } from '../../lib/access/use-access'

type CanProps = {
  action: string
  resource: string
  /** Shown instead when the user may not (or before access has loaded). */
  fallback?: React.ReactNode
  children: React.ReactNode
}

/** Renders its children only when the signed-in user may `action` on `resource` — cosmetic; the api decides (RFC 0112 §10). */
export function Can({ action, resource, fallback = null, children }: CanProps) {
  const { can } = useAccess()
  return <>{can(action, resource) ? children : fallback}</>
}
