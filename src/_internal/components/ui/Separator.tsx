import * as Radix from '@radix-ui/react-separator'
import { cn } from '@internal/lib'

interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical'
  className?: string
}

export function Separator({ orientation = 'horizontal', className }: SeparatorProps) {
  return <Radix.Root orientation={orientation} className={cn('shrink-0', className)} />
}
