import type { ReactNode } from 'react'

const s = {
  shell: 'flex w-full h-screen overflow-hidden',
  body: {
    root: 'flex flex-col flex-1 min-w-0 overflow-hidden',
    content: 'flex-1 overflow-y-auto p-6 bg-white dark:bg-zinc-950',
  },
}

interface LayoutProps {
  sidebar: ReactNode
  appBar: ReactNode
  children: ReactNode
}

export function Layout({ sidebar, appBar, children }: LayoutProps) {
  return (
    <div className={s.shell}>
      {sidebar}
      <div className={s.body.root}>
        {appBar}
        <div className={s.body.content}>{children}</div>
      </div>
    </div>
  )
}
