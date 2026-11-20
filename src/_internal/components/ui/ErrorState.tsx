import { useState, type ReactNode } from 'react'
import { cn } from '../../lib'
import { Button } from './Button'
import { Error as ErrorIcon } from './icons'
import { Icon, type IconProps } from './Icon'
import { Flex } from './layout/Flex'
import { Heading } from './typography/Heading'
import { Text } from './typography/Text'
import { kitMessages } from '@internal/lib'

const s = {
  root: {
    base: 'items-center justify-center text-center',
    size: { '2': 'py-8 gap-2', '3': 'py-12 gap-3', '4': 'py-16 gap-4' },
  },
  icon: {
    base: 'text-subtle-foreground',
    size: { '2': 'text-2xl', '3': 'text-3xl', '4': 'text-4xl' },
  },
  details: {
    toggle: 'text-subtle-foreground hover:text-muted-foreground underline underline-offset-2 cursor-pointer',
    body: 'max-w-md whitespace-pre-wrap text-start font-mono text-xs text-muted-foreground bg-muted rounded-md px-3 py-2',
  },
}

export interface ErrorStateProps {
  icon?: IconProps['icon']
  title: string
  message?: string
  onRetry?: () => void
  retryLabel?: string
  details?: string
  size?: '2' | '3' | '4'
  className?: string
  action?: ReactNode
}

export function ErrorState({
  icon = ErrorIcon,
  title,
  message,
  onRetry,
  retryLabel = 'Retry',
  details,
  size = '3',
  className,
  action,
}: ErrorStateProps) {
  const [detailsOpen, setDetailsOpen] = useState(false)

  return (
    <Flex direction="column" className={cn(s.root.base, s.root.size[size], className)}>
      <Icon icon={icon} size="xl" className={cn(s.icon.base, s.icon.size[size])} />
      <Heading role="heading">{title}</Heading>
      {message && (
        <Text role="body" color="muted" className="max-w-md">
          {message}
        </Text>
      )}
      {(onRetry || action) && (
        <Flex gap="2">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              {retryLabel}
            </Button>
          )}
          {action}
        </Flex>
      )}
      {details && (
        <Flex direction="column" align="center" gap="2">
          <button type="button" className={s.details.toggle} onClick={() => setDetailsOpen((v) => !v)}>
            {detailsOpen ? kitMessages().feedback.hideDetails : kitMessages().feedback.showDetails}
          </button>
          {detailsOpen && (
            <pre className={s.details.body} dir="ltr">
              {details}
            </pre>
          )}
        </Flex>
      )}
    </Flex>
  )
}
