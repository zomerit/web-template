import type { ReactNode } from 'react'
import type { ApiError } from '../../lib/api-error'
import { ErrorState } from '../ui/ErrorState'
import { Flex } from '../ui/layout/Flex'
import { Heading } from '../ui/typography/Heading'
import { Text } from '../ui/typography/Text'
import { kitMessages } from '@internal/lib'

export interface PublicPageProps {
  /** The page's own title: "Your quote", "Book an appointment". */
  title: string
  /** The business or app it belongs to, shown above the title. */
  brand?: ReactNode
  /** A logo beside the brand — an `<img>` resolved with `withBase`. */
  logo?: ReactNode
  /** Page-scoped failure: an expired link, a missing document. Renders instead of the content. */
  error?: ApiError | string | null
  onRetry?: () => void
  /** A line under the content: who to contact, the business's address. */
  footer?: ReactNode
  children?: ReactNode
}

const s = {
  // Its own scroll area: the app pins `body` (base.css), so a page taller than the window scrolls here.
  root: 'h-full w-full overflow-y-auto overscroll-contain bg-surface-sunken',
  column: 'mx-auto w-full max-w-2xl px-4 py-8 md:py-14',
  card: 'rounded-2xl border border-border bg-surface p-5 shadow-raised md:p-8',
}

/**
 * A page outside the app shell for someone who isn't signed in (RFC 0132 §7, P2): a customer
 * accepting a quote, booking a slot, checking a ticket. One column, the business's name and logo,
 * no navigation — it reached here by a link, and shows only what that link is for. Failures render
 * as `ErrorState`, as in `<Page>`. Routes using it live under `/public/`.
 */
export function PublicPage({ title, brand, logo, error, onRetry, footer, children }: PublicPageProps) {
  const errorMessage = typeof error === 'string' ? error : error?.message
  return (
    <div className={s.root} data-component="PublicPage">
      <main className={s.column}>
        <Flex direction="column" gap="5">
          {(brand || logo) && (
            <Flex align="center" gap="2" data-part="brand">
              {logo}
              {brand && (
                <Text role="label" className="text-muted-foreground">
                  {brand}
                </Text>
              )}
            </Flex>
          )}
          <div className={s.card} data-part="body">
            {errorMessage ? (
              <ErrorState
                title={kitMessages().layout.publicLinkFailed}
                message={errorMessage}
                onRetry={onRetry}
                size="3"
              />
            ) : (
              <Flex direction="column" gap="4">
                <Heading role="title" as="h1">
                  {title}
                </Heading>
                {children}
              </Flex>
            )}
          </div>
          {footer && (
            <Text role="caption" className="text-center text-muted-foreground" data-part="footer">
              {footer}
            </Text>
          )}
        </Flex>
      </main>
    </div>
  )
}
