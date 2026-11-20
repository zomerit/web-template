import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import * as Radix from '@radix-ui/react-accordion'
import { cn } from '@internal/lib'
import { Icon } from './Icon'
import { KeyboardArrowDown } from './icons'

export function Accordion(props: ComponentPropsWithoutRef<typeof Radix.Root>) {
  return <Radix.Root {...props} />
}

export function AccordionItem({ className, ...props }: ComponentPropsWithoutRef<typeof Radix.Item>) {
  return <Radix.Item className={cn('border-b border-border', className)} {...props} />
}

export function AccordionTrigger({ children, className, ...props }: ComponentPropsWithoutRef<typeof Radix.Trigger>) {
  return (
    <Radix.Header className="flex">
      <Radix.Trigger
        className={cn(
          'flex flex-1 min-h-10 items-center justify-between gap-3 py-4 text-sm text-start font-medium text-foreground transition-colors duration-fast cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring rounded-sm hover:text-primary [&[data-state=open]>[data-part=chevron]]:rotate-180',
          className
        )}
        {...props}
      >
        {children}
        <span
          data-part="chevron"
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-subtle-foreground transition-transform duration-base"
        >
          <Icon icon={KeyboardArrowDown} size="md" />
        </span>
      </Radix.Trigger>
    </Radix.Header>
  )
}

export function AccordionContent({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Radix.Content> & { children: ReactNode }) {
  return (
    <Radix.Content
      className={cn(
        'overflow-hidden text-sm text-muted-foreground',
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        className
      )}
      {...props}
    >
      <div className="pb-4">{children}</div>
    </Radix.Content>
  )
}
