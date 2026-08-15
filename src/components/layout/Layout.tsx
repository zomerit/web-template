import { $t } from '@/app/i18n'
import { NAV_ITEMS } from '@/app/nav-items'
import { logout, useAccountStore } from '@/features/account'
import { Logout } from '@/icons'
import { Layout as InternalLayout, UserMenu, type UserMenuItem } from '@internal/components/layout'
import type { ReactNode } from 'react'

const s = {
  avatar: 'w-8.5 h-8.5 rounded-full cursor-pointer select-none',
  avatarFallback: 'rounded-full bg-blue-500 text-white text-xs font-bold',
}

function initials(first?: string | null, last?: string | null, email?: string | null) {
  const f = first?.[0] ?? ''
  const l = last?.[0] ?? ''
  // Undefined when there's nothing to show — UserMenu falls back to a person icon.
  return (f + l).toUpperCase() || email?.[0]?.toUpperCase() || undefined
}

function UserSlot() {
  const account = useAccountStore((s) => s.account)
  const name = account ? [account.firstName, account.lastName].filter(Boolean).join(' ') || account.email : ''
  const fallback = account ? initials(account.firstName, account.lastName, account.email) : undefined

  const items: UserMenuItem[] = [
    {
      label: $t.userMenu.logOff,
      icon: Logout,
      onSelect: logout,
      destructive: true,
    },
  ]

  return (
    <UserMenu
      identity={{ name, fallback }}
      items={items}
      avatarClassName={s.avatar}
      avatarFallbackClassName={s.avatarFallback}
    />
  )
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <InternalLayout navItems={NAV_ITEMS} userSlot={<UserSlot />}>
      {children}
    </InternalLayout>
  )
}
