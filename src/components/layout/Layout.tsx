import { NAV_ITEMS } from '@/app/nav-items'
import { Layout as InternalLayout, UserMenu } from '@internal/components/layout'
import type { ReactNode } from 'react'

const s = {
  avatar: 'w-8.5 h-8.5 rounded-full cursor-pointer select-none',
  avatarFallback: 'rounded-full bg-blue-500 text-white text-xs font-bold',
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <InternalLayout
      navItems={NAV_ITEMS}
      userSlot={
        <UserMenu identity={{ fallback: '?' }} avatarClassName={s.avatar} avatarFallbackClassName={s.avatarFallback} />
      }
    >
      {children}
    </InternalLayout>
  )
}
