import { useEffect } from 'react'
import { isRehearsalBuild, rehearsalTitle } from '../../lib/rehearsal-build'
import { kitMessages } from '@internal/lib'

const s = {
  // The frame's top edge, above everything and never in the way of a click.
  edge: 'pointer-events-none fixed inset-x-0 top-0 z-marker h-[calc(var(--safe-top,0px)+3px)] bg-warning',
  // A small tab hanging from the edge, centred, so it rarely covers a header's own controls.
  tab: 'pointer-events-none fixed left-1/2 top-[calc(var(--safe-top,0px)+3px)] z-marker -translate-x-1/2 rounded-b-md bg-warning px-3 pb-0.5 text-sm font-semibold text-warning-foreground shadow-raised',
}

/**
 * Marks a Rehearsal build on every page: a warning-coloured edge with a "Rehearsal" tab, and the
 * tab title prefixed. Its address is otherwise the only thing telling it apart from the live app,
 * and someone who changes data there believing it is a test — or tests on Live believing it is
 * Rehearsal — has made a real mistake. Mounted once by `bootstrap`; renders nothing on any other
 * build (local dev, the Build Server preview, Live).
 */
export function RehearsalMarker() {
  const on = isRehearsalBuild()

  // The app may set its own title per page, so the prefix is re-applied whenever it changes.
  useEffect(() => {
    if (!on) return
    const apply = () => {
      const next = rehearsalTitle(document.title)
      if (document.title !== next) document.title = next
    }
    apply()
    const observer = new MutationObserver(apply)
    observer.observe(document.head, { subtree: true, childList: true, characterData: true })
    return () => observer.disconnect()
  }, [on])

  if (!on) return null

  return (
    <>
      <div className={s.edge} data-component="RehearsalMarker" data-part="edge" aria-hidden />
      <div className={s.tab} data-component="RehearsalMarker" data-part="tab">
        {kitMessages().feedback.rehearsal}
      </div>
    </>
  )
}
