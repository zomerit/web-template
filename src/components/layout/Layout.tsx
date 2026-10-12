import { $t } from '@/app/i18n'
import { NAV_ITEMS } from '@/app/nav-items'
import { accountInitials, logout, ProfileDialog, useAccountStore } from '@/features/account'
import { Logout, Person } from '@/icons'
import { Layout as InternalLayout, UserMenu, UserMenuBuild, type UserMenuItem } from '@internal/components/layout'
import { useState, type ReactNode } from 'react'

const s = {
  avatar: 'w-8.5 h-8.5 rounded-full cursor-pointer select-none',
  avatarFallback: 'rounded-full bg-blue-500 text-white text-xs font-bold',
}

function UserSlot() {
  const account = useAccountStore((s) => s.account)
  const apiVersion = useAccountStore((s) => s.version?.version)
  const name = account ? [account.firstName, account.lastName].filter(Boolean).join(' ') || account.email : ''
  const [accountOpen, setAccountOpen] = useState(false)

  const items: UserMenuItem[] = [
    {
      label: $t.userMenu.account,
      icon: Person,
      onSelect: () => setAccountOpen(true),
    },
    {
      label: $t.userMenu.logOff,
      icon: Logout,
      onSelect: logout,
      destructive: true,
    },
  ]

  return (
    <>
      <UserMenu
        identity={{ name, fallback: accountInitials(account), photoUrl: account?.photoUrl }}
        items={items}
        avatarClassName={s.avatar}
        avatarFallbackClassName={s.avatarFallback}
        // So a bug report can carry the build: clicking copies it with the api version.
        footer={<UserMenuBuild details={{ API: apiVersion }} />}
      />
      <ProfileDialog open={accountOpen} onOpenChange={setAccountOpen} />
    </>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <InternalLayout navItems={NAV_ITEMS} userSlot={<UserSlot />}>
      {children}
    </InternalLayout>
  )
}
