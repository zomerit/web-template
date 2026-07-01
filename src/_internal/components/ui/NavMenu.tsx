import type { ReactNode, ComponentPropsWithoutRef } from 'react'
import * as Radix from '@radix-ui/react-navigation-menu'

export function NavMenu({
  children,
  orientation,
  className,
}: {
  children: ReactNode
  orientation?: 'horizontal' | 'vertical'
  className?: string
}) {
  return (
    <Radix.Root orientation={orientation} className={className}>
      {children}
    </Radix.Root>
  )
}

export function NavMenuList({ children, className }: { children: ReactNode; className?: string }) {
  return <Radix.List className={className}>{children}</Radix.List>
}

export function NavMenuItem({ children }: { children: ReactNode }) {
  return <Radix.Item>{children}</Radix.Item>
}

export function NavMenuLink(props: ComponentPropsWithoutRef<typeof Radix.Link>) {
  return <Radix.Link {...props} />
}
