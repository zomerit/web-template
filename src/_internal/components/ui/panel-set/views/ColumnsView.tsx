import { useEffect, useEffectEvent, useRef } from 'react'
import { cn } from '@internal/lib'
import { ScrollArea } from '../../ScrollArea'
import { Text } from '../../typography/Text'
import { Heading } from '../../typography/Heading'
import { JumpSelect } from '../JumpSelect'
import { PanelCaption } from '../PanelCaption'
import { scrollToPanel } from '../scroll-to-panel'
import type { PanelDef } from '../types'
import { headingTag, scrollBehavior } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  root: (fill: boolean) => cn('flex min-w-0 flex-col', fill && 'h-full min-h-0'),
  row: {
    regular: (fill: boolean) => cn('flex min-w-0 gap-4 overflow-x-auto pb-2', fill ? 'h-full min-h-0' : 'items-start'),
    compact: (fill: boolean) =>
      cn('flex min-w-0 snap-x snap-mandatory gap-4 overflow-x-auto no-scrollbar', fill && 'min-h-0 flex-1'),
  },
  column: {
    sm: 'w-70',
    md: 'w-80',
    lg: 'w-96',
    compact: 'w-full snap-start',
  },
  columnBase: (fill: boolean) =>
    cn('flex shrink-0 flex-col gap-3 rounded-lg border border-border bg-surface-sunken p-3', fill && 'min-h-0'),
  header: 'flex min-w-0 flex-col gap-0.5 px-1',
  body: 'min-w-0',
  fillBody: 'min-h-0 flex-1',
}

/** `columns` — panels side by side as fixed-width columns; one column per screen when narrow. */
export function ColumnsView({ model, compact, labels, headingLevel, idFor, options }: BuiltInViewProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const spied = useRef<string | null>(null)
  const jumping = useRef(false)
  const firstScroll = useRef(true)
  const width = options.columns?.columnWidth ?? 'md'
  const fill = options.columns?.fill === true
  const Tag = headingTag(headingLevel)

  // Compact: the column snapped into view is the active one.
  const onSnap = useEffectEvent((id: string) => {
    if (jumping.current) return
    spied.current = id
    model.setActive(id, 'scroll')
  })
  const key = model.panels.map((p) => p.id).join('\n')
  useEffect(() => {
    const row = rowRef.current
    if (!compact || !row || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((entry) => entry.isIntersecting)
        const id = (seen?.target as HTMLElement | undefined)?.dataset.panelSection
        if (id) onSnap(id)
      },
      { root: row, threshold: 0.6 }
    )
    row.querySelectorAll('[data-panel-section]').forEach((col) => observer.observe(col))
    return () => observer.disconnect()
  }, [compact, key])

  // Compact: choosing a column elsewhere (Select, URL) scrolls the row to it.
  useEffect(() => {
    if (!compact || !model.explicit || !model.active || model.active === spied.current) return
    const col = document.getElementById(idFor(model.active))
    if (!col) return
    scrollToPanel(col, firstScroll.current ? 'auto' : scrollBehavior(), jumping, rowRef.current)
    firstScroll.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.active, model.explicit, compact])

  const column = (panel: PanelDef) => (
    <section
      key={panel.id}
      id={idFor(panel.id)}
      data-panel-section={panel.id}
      {...tourAnchor.panel(panel.id)}
      aria-labelledby={`${idFor(panel.id)}-h`}
      className={cn(s.columnBase(fill), compact ? s.column.compact : s.column[width])}
    >
      <div className={s.header}>
        <Heading as={Tag} role="subheading" id={`${idFor(panel.id)}-h`}>
          <PanelCaption panel={panel} labels={labels} />
        </Heading>
        {panel.description && (
          <Text role="caption" color="muted">
            {panel.description}
          </Text>
        )}
      </div>
      {fill ? <ScrollArea className={s.fillBody}>{panel.body}</ScrollArea> : <div className={s.body}>{panel.body}</div>}
    </section>
  )

  return (
    <div className={s.root(fill)}>
      {compact && model.panels.length > 1 && <JumpSelect model={model} labels={labels} />}
      <div ref={rowRef} className={compact ? s.row.compact(fill) : s.row.regular(fill)} data-part="columns">
        {model.panels.map(column)}
      </div>
    </div>
  )
}
