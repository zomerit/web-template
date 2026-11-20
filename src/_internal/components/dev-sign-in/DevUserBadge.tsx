import { kitMessages } from '@internal/lib'
import { useState } from 'react'
import { devSignOut, getDevUser, getFrameToken } from '@internal/lib/session-token'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@internal/ui/DropdownMenu'
import { Icon } from '@internal/ui/Icon'
import { AccountCircle, KeyboardArrowDown } from '@internal/ui/icons'
import { PARAM_DEV_SIGN_IN } from './resolve-dev-sign-in'

// Bottom-right, above the compact nav and action bars (the NavRibbon's user menu sits bottom-left).
const s = {
  trigger:
    'fixed end-3 bottom-[calc(0.75rem+var(--bottom-nav-height,0px)+var(--bottom-action-bar-height,0px))] z-drawer flex max-w-[min(18rem,calc(100vw-24px))] items-center gap-1.5 rounded-full border border-border bg-surface-raised/95 px-2.5 py-1 text-xs text-muted-foreground shadow-raised backdrop-blur hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
  email: 'truncate',
}

/** Shown only where a person is looking at the app directly: not framed in the studio, not under a test driver. */
function visible(): boolean {
  if (typeof window === 'undefined' || window.parent !== window) return false
  if (typeof navigator !== 'undefined' && navigator.webdriver === true) return false
  // Only a dev sign-in session: the old bypass (Sapilon's own apps, un-migrated projects) writes neither.
  return !!getDevUser() && !!getFrameToken()
}

/**
 * Who this tab is signed in as under dev sign-in (RFC 0101 §6.4), with Switch user and Sign out.
 * Rendered by `bootstrap` only when `VITE_DEV_BYPASS_AUTH=true`.
 */
export function DevUserBadge() {
  const [user] = useState(() => (visible() ? getDevUser() : undefined))
  if (!user) return null

  function switchUser() {
    const url = new URL(location.href)
    url.searchParams.set(PARAM_DEV_SIGN_IN, '')
    location.assign(url.toString())
  }

  function signOut() {
    devSignOut()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={s.trigger}
          aria-label={kitMessages().devSignIn.signedInAs(user)}
          data-component="DevUserBadge"
        >
          <Icon icon={AccountCircle} size="sm" />
          <span className={s.email}>{user}</span>
          <Icon icon={KeyboardArrowDown} size="xs" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end">
        <DropdownMenuItem onSelect={switchUser}>{kitMessages().devSignIn.switchUser}</DropdownMenuItem>
        <DropdownMenuItem onSelect={signOut}>{kitMessages().devSignIn.signOut}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
