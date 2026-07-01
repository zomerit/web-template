import type { ReactNode } from 'react'

const s = {
  shell: 'flex flex-col w-full h-screen overflow-hidden',
  content: 'flex-1 overflow-y-auto p-6 bg-white dark:bg-zinc-950',
}

interface LayoutProps {
  topNav: ReactNode
  children: ReactNode
}

export function Layout({ topNav, children }: LayoutProps) {
  return (
    <div className={s.shell}>
      {topNav}
      <div className={s.content}>{children}</div>
    </div>
  )
}
