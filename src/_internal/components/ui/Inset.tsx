import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@internal/lib'

export type InsetSide = 'all' | 'x' | 'y' | 'top' | 'bottom' | 'left' | 'right'

interface InsetProps extends ComponentPropsWithoutRef<'div'> {
  side?: InsetSide
  clip?: 'border-box' | 'padding-box'
}

// Matches Card's default size '2' padding (p-4) so the two are designed as a pair.
const SIDE: Record<InsetSide, string> = {
  all: '-m-4',
  x: '-mx-4',
  y: '-my-4',
  top: '-mt-4',
  bottom: '-mb-4',
  left: '-ml-4',
  right: '-mr-4',
}

export function Inset({ side = 'all', clip = 'border-box', className, ...props }: InsetProps) {
  return (
    <div
      className={cn(SIDE[side], clip === 'border-box' && 'overflow-hidden rounded-[inherit]', className)}
      {...props}
    />
  )
}
