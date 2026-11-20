import { createContext, useContext } from 'react'
import type { ComponentPropsWithoutRef, ComponentPropsWithRef } from 'react'
import { cn } from '@internal/lib'
import type { TableSize } from './types'

const SizeContext = createContext<TableSize>('md')

const CELL_PADDING: Record<TableSize, string> = {
  sm: 'px-2 py-1.5 text-xs',
  md: 'px-4 py-3 text-sm',
  lg: 'px-5 py-3.5 text-base',
}

const HEADER_PADDING: Record<TableSize, string> = {
  sm: 'px-2 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-base',
}

interface RootProps extends ComponentPropsWithRef<'table'> {
  size?: TableSize
  layout?: 'auto' | 'fixed'
}

export function Root({ size = 'md', layout = 'auto', className, children, ...props }: RootProps) {
  return (
    <SizeContext.Provider value={size}>
      <div className="w-full overflow-x-auto">
        <table className={cn('w-full border-collapse', layout === 'fixed' && 'table-fixed', className)} {...props}>
          {children}
        </table>
      </div>
    </SizeContext.Provider>
  )
}

export function Header({ className, ...props }: ComponentPropsWithoutRef<'thead'>) {
  return <thead className={cn('border-b border-border', className)} {...props} />
}

export function Body({ className, ...props }: ComponentPropsWithoutRef<'tbody'>) {
  return <tbody className={className} {...props} />
}

export function Row({ className, ...props }: ComponentPropsWithoutRef<'tr'>) {
  return (
    <tr
      className={cn('border-b border-border last:border-0 hover:bg-muted/50 transition-colors', className)}
      {...props}
    />
  )
}

export function ColumnHeaderCell({ className, ...props }: ComponentPropsWithoutRef<'th'>) {
  const size = useContext(SizeContext)
  return (
    <th
      scope="col"
      className={cn(
        'text-start font-semibold text-foreground select-none whitespace-nowrap',
        HEADER_PADDING[size],
        className
      )}
      {...props}
    />
  )
}

export function RowHeaderCell({ className, ...props }: ComponentPropsWithoutRef<'th'>) {
  const size = useContext(SizeContext)
  return (
    <th
      scope="row"
      className={cn('text-start font-medium text-foreground', CELL_PADDING[size], className)}
      {...props}
    />
  )
}

export function Cell({ className, ...props }: ComponentPropsWithoutRef<'td'>) {
  const size = useContext(SizeContext)
  return <td className={cn('text-foreground', CELL_PADDING[size], className)} {...props} />
}
