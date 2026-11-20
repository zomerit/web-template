import { useEffect, useRef } from 'react'
import { cn } from '@internal/lib'
import { Heading } from '../../typography/Heading'
import { Text } from '../../typography/Text'
import { JumpSelect } from '../JumpSelect'
import { scrollToPanel } from '../scroll-to-panel'
import { StatusGlyph } from '../StatusGlyph'
import { useScrollSpy } from '../use-scroll-spy'
import { headingTag, scrollBehavior } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  root: {
    start: 'flex min-w-0 flex-row-reverse items-start gap-8',
    end: 'flex min-w-0 items-start gap-8',
    compact: 'flex min-w-0 flex-col',
  },
  sections: 'flex min-w-0 flex-1 flex-col gap-10',
  section: (compact: boolean) => cn('flex min-w-0 flex-col gap-3', compact ? 'scroll-mt-16' : 'scroll-mt-4'),
  header: 'flex min-w-0 flex-col gap-1',
  title: 'flex min-w-0 items-center gap-2',
  toc: {
    /** As wide as its widest entry, up to 224px — past that, entries wrap. */
    nav: 'sticky top-4 w-max min-w-32 max-w-56 shrink-0 self-start',
    list: 'flex flex-col gap-0.5 border-s border-border',
    label: 'flex min-w-0 flex-col',
    /** A zero-height bold copy of the title, so the current entry's weight doesn't resize the list. */
    sizer: 'invisible h-0 overflow-hidden font-medium',
    entry:
      '-ms-px flex w-full items-center gap-2 border-s-2 border-transparent px-3 py-1.5 text-start text-sm text-muted-foreground cursor-pointer outline-none transition-colors duration-fast hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:min-h-11 aria-[current=location]:border-primary aria-[current=location]:text-primary aria-[current=location]:font-medium disabled:cursor-default disabled:opacity-50',
  },
}

/** `document` — every panel on one page, with a table of contents that follows the scroll. */
export function DocumentView({ model, compact, labels, headingLevel, idFor, options, ariaLabel }: BuiltInViewProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const spied = useRef<string | null>(null)
  const jumping = useRef(false)
  const firstScroll = useRef(true)
  const { toc = true, tocPosition = 'end' } = options.document ?? {}
  const showToc = !compact && toc && model.panels.length >= 3
  const Tag = headingTag(headingLevel)

  useScrollSpy(
    rootRef,
    model.panels.map((p) => p.id),
    (id) => {
      spied.current = id
      model.setActive(id, 'scroll')
    },
    jumping
  )

  // A change of `active` from anywhere but the spy scrolls to it; a deep link on load jumps there.
  useEffect(() => {
    if (!model.explicit || !model.active || model.active === spied.current) return
    const section = document.getElementById(idFor(model.active))
    if (!section) return
    scrollToPanel(section, firstScroll.current ? 'auto' : scrollBehavior(), jumping)
    firstScroll.current = false
    // idFor is derived from a stable useId in the set; only the target matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.active, model.explicit])

  const sections = (
    <div className={s.sections} data-part="sections">
      {model.panels.map((panel) => (
        <section
          key={panel.id}
          id={idFor(panel.id)}
          data-panel-section={panel.id}
          aria-labelledby={`${idFor(panel.id)}-h`}
          className={s.section(compact)}
        >
          <div className={s.header}>
            <div className={s.title}>
              <Heading as={Tag} role="heading" id={`${idFor(panel.id)}-h`}>
                {panel.caption ?? panel.title}
              </Heading>
              {panel.status && <StatusGlyph status={panel.status} label={labels.status[panel.status]} />}
            </div>
            {panel.description && <Text color="muted">{panel.description}</Text>}
          </div>
          {panel.body}
        </section>
      ))}
    </div>
  )

  if (compact || !showToc) {
    return (
      <div ref={rootRef} className={s.root.compact}>
        {compact && model.panels.length > 1 && <JumpSelect model={model} labels={labels} />}
        {sections}
      </div>
    )
  }

  return (
    <div ref={rootRef} className={s.root[tocPosition]}>
      {sections}
      <nav aria-label={ariaLabel ?? labels.toc} className={s.toc.nav} data-part="toc">
        <ul className={s.toc.list}>
          {model.panels.map((panel) => (
            <li key={panel.id}>
              <button
                type="button"
                className={s.toc.entry}
                {...tourAnchor.panel(panel.id)}
                disabled={panel.disabled}
                aria-current={panel.id === model.active ? 'location' : undefined}
                onClick={() => {
                  spied.current = null
                  model.setActive(panel.id)
                  // Re-picking the current entry doesn't change `active`; scroll to it anyway.
                  if (panel.id === model.active) {
                    const section = document.getElementById(idFor(panel.id))
                    if (section) scrollToPanel(section, scrollBehavior(), jumping)
                  }
                }}
              >
                <span className={s.toc.label}>
                  {panel.title}
                  <span className={s.toc.sizer} aria-hidden>
                    {panel.title}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
