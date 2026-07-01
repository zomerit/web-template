import { cn } from '@internal/lib'
import * as Radix from '@radix-ui/react-avatar'
import type { ReactNode } from 'react'

interface AvatarProps {
  children: ReactNode
  src?: string | null
  className?: string
  fallbackClassName?: string
}

export function Avatar({ children, src, className, fallbackClassName }: AvatarProps) {
  return (
    <Radix.Root className={className}>
      {src && <Radix.Image src={src} className="w-full h-full object-cover rounded-full" />}
      <Radix.Fallback className={cn('w-full h-full flex items-center justify-center', fallbackClassName)}>
        {children}
      </Radix.Fallback>
    </Radix.Root>
  )
}
