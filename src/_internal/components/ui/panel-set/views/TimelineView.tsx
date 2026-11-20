import { useEffect, useRef } from 'react'
import { cn } from '@internal/lib'
import { Icon } from '../../Icon'
import { Heading } from '../../typography/Heading'
import { Text } from '../../typography/Text'
import { scrollToPanel } from '../scroll-to-panel'
import { StatusGlyph } from '../StatusGlyph'
import type { PanelDef, PanelStatus } from '../types'
import { headingTag, scrollBehavior } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const MARKER_FILL: Record<PanelStatus, string> = {
  complete: 'bg-success text-success-foreground',
  error: 'bg-destructive text-destructive-foreground',
  warning: 'bg-warning text-warning-foreground',
}

const s = {
  list: 'relative flex min-w-0 flex-col gap-8 before:absolute before:inset-y-0 before:start-3 before:w-px before:bg-border-strong',
  entry: (compact: boolean) => cn('relative flex min-w-0 gap-4 scroll-mt-4', compact && 'flex-col gap-1 ps-10'),
  gutter: 'w-32 shrink-0 pt-0.5 ps-10',
  markerSlot: 'absolute start-0 top-0 flex size-6 items-center justify-center',
  marker: (kind: 'dot' | 'icon' | 'number', fill: string) =>
    cn(
      'flex shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums',
      kind === 'dot' ? 'size-3' : 'size-6',
      fill
    ),
  body: 'flex min-w-0 flex-1 flex-col gap-2',
  headingButton:
    'min-w-0 rounded-sm text-start cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
  title: 'flex min-w-0 items-center gap-2',
}

function markerFill(panel: PanelDef, active: boolean): string {
  if (panel.status) return MARKER_FILL[panel.status]
  return active ? 'bg-primary text-primary-foreground' : 'bg-border-strong text-foreground'
}

function DateText({ date }: { date: PanelDef['date'] }) {
  if (date === undefined) return null
  return (
    <Text role="caption" color="muted">
      {typeof date === 'string' ? <time>{date}</time> : date}
    </Text>
  )
}

/** `timeline` — entries on a vertical line with markers and dates; the date moves above the title when narrow. */
export function TimelineView({ model, compact, labels, headingLevel, idFor, options, ariaLabel }: BuiltInViewProps) {
  const jumping = useRef(false)
  const firstScroll = useRef(true)
  const kind = options.timeline?.marker ?? 'dot'
  const Tag = headingTag(headingLevel)

  // A linked or chosen entry scrolls into view. There is no spy: an event log has no "current section".
  useEffect(() => {
    if (!model.explicit || !model.active) return
    const entry = document.getElementById(idFor(model.active))
    if (!entry) return
    scrollToPanel(entry, firstScroll.current ? 'auto' : scrollBehavior(), jumping)
    firstScroll.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.active, model.explicit])

  return (
    <ol className={s.list} aria-label={ariaLabel}>
      {model.panels.map((panel) => {
        const active = panel.id === model.active
        return (
          <li
            key={panel.id}
            id={idFor(panel.id)}
            data-panel-section={panel.id}
            aria-current={active && model.explicit ? 'true' : undefined}
            className={s.entry(compact)}
          >
            <span className={s.markerSlot} aria-hidden>
              <span className={s.marker(kind, markerFill(panel, active))}>
                {kind === 'icon' && panel.icon && <Icon icon={panel.icon} size="xs" />}
                {kind === 'number' && panel.index + 1}
              </span>
            </span>
            {compact ? (
              <DateText date={panel.date} />
            ) : (
              <div className={s.gutter}>
                <DateText date={panel.date} />
              </div>
            )}
            <div className={s.body}>
              <div className={s.title}>
                <Heading as={Tag} role="subheading" id={`${idFor(panel.id)}-h`}>
                  <button
                    type="button"
                    className={s.headingButton}
                    {...tourAnchor.panel(panel.id)}
                    disabled={panel.disabled}
                    onClick={() => model.setActive(panel.id)}
                  >
                    {panel.caption ?? panel.title}
                  </button>
                </Heading>
                {panel.status && <StatusGlyph status={panel.status} label={labels.status[panel.status]} />}
              </div>
              {panel.description && <Text color="muted">{panel.description}</Text>}
              {panel.body}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
