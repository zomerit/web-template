import type { ReactNode } from 'react'

const s = {
  root: 'flex flex-col items-center justify-center gap-1 h-14 shrink-0',
  mark: 'w-8 h-8 rounded-lg bg-white/20 text-white flex items-center justify-center font-bold text-sm shrink-0',
  name: 'font-semibold text-[10px] text-white whitespace-nowrap overflow-hidden',
}

interface BrandProps {
  collapsed: boolean
  mark: ReactNode
  name: string
}

export function Brand({ collapsed, mark, name }: BrandProps) {
  return (
    <div className={s.root}>
      <div className={s.mark}>{mark}</div>
      {!collapsed && <span className={s.name}>{name}</span>}
    </div>
  )
}
