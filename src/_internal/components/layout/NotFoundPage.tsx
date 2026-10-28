import { useNavigate } from 'react-router-dom'
import { Button } from '../ui/Button'
import { ErrorState } from '../ui/ErrorState'
import { SearchOff } from '@internal/ui/icons'
import { Page } from './Page'

export interface NotFoundPageProps {
  /** Where the way back leads — the app's first page. Defaults to `/`. */
  homeTo?: string
  /** The way back's label, naming that page. Defaults to "Go to the home page". */
  homeLabel?: string
}

/**
 * The page for an address no route matches — the `path="*"` route of every `<Routes>` inside the
 * shell. Without it an unknown address renders an empty Main under the header, with no hint that
 * the address is wrong.
 */
export function NotFoundPage({ homeTo = '/', homeLabel = 'Go to the home page' }: NotFoundPageProps) {
  const navigate = useNavigate()
  return (
    <Page title="Page not found">
      <ErrorState
        icon={SearchOff}
        title="This page doesn't exist"
        message="The address may be mistyped, or the page has moved."
        size="4"
        action={
          <Button variant="outline" onClick={() => navigate(homeTo)}>
            {homeLabel}
          </Button>
        }
      />
    </Page>
  )
}
