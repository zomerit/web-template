import { useEffect } from 'react'

const SEPARATOR = ' · '

/** The page title this module last put in front of the document title, if it is still there. */
let pageTitle: string | null = null

/** The document title without our own page prefix — whatever the app itself set (`:: Project`). */
function appTitle(): string {
  const current = document.title
  if (pageTitle === null) return current
  if (current === pageTitle) return ''
  const prefix = pageTitle + SEPARATOR
  return current.startsWith(prefix) ? current.slice(prefix.length) : current
}

/** "Tasks · :: Acme" — the page first, so a tab strip or a screen reader's window list leads with it. */
export function composeDocumentTitle(title: string, app: string): string {
  return app ? `${title}${SEPARATOR}${app}` : title
}

/**
 * WCAG 2.4.2 (Page Titled): name the current page in the document title while it is mounted.
 *
 * Only ever adds and removes its own prefix, never restores a remembered string — the app sets
 * its part asynchronously (a project name once it loads), and a snapshot taken at mount would
 * put the stale one back on the way out.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const app = appTitle()
    pageTitle = title
    document.title = composeDocumentTitle(title, app)
    return () => {
      const rest = appTitle()
      pageTitle = null
      document.title = rest
    }
  }, [title])
}
