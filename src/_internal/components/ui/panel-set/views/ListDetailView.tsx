import { useLayoutEffect, useRef } from 'react'
import * as RadixTabs from '@radix-ui/react-tabs'
import { Icon } from '../../Icon'
import { IconButton } from '../../IconButton'
import { ChevronLeft, ChevronRight } from '../../icons'
import { Heading } from '../../typography/Heading'
import { Text } from '../../typography/Text'
import { PanelCaption } from '../PanelCaption'
import type { PanelDef, PanelSetLabels } from '../types'
import { headingTag } from './view-props'
import { keepMountedProps } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  regular: {
    root: 'flex min-w-0 items-start gap-8',
    /** As wide as its widest row, up to `listWidth` — past that, rows truncate or wrap. */
    list: {
      sm: 'flex w-max min-w-32 max-w-56 shrink-0 flex-col gap-1',
      md: 'flex w-max min-w-32 max-w-72 shrink-0 flex-col gap-1',
      lg: 'flex w-max min-w-32 max-w-86 shrink-0 flex-col gap-1',
    },
    content: 'min-w-0 flex-1 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
  },
  row: 'flex w-full min-w-0 items-center gap-2 rounded-md px-3 py-2 text-start text-sm text-foreground cursor-pointer outline-none transition-colors duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:min-h-11 data-[state=active]:bg-muted data-[state=active]:font-medium disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent',
  rowText: 'flex min-w-0 flex-1 flex-col items-start gap-0.5',
  /** A zero-height bold copy of the caption, so the active row's weight doesn't resize the list. */
  sizer: 'invisible -mt-0.5 h-0 overflow-hidden font-medium',
  chevron: 'shrink-0 text-subtle-foreground',
  compact: {
    list: 'flex min-w-0 flex-col gap-1',
    detail: 'flex min-w-0 flex-col gap-4',
    header: 'flex min-w-0 items-center gap-2',
    heading: 'min-w-0 outline-none',
  },
}

function RowText({ panel, labels, sized }: { panel: PanelDef; labels: PanelSetLabels; sized?: boolean }) {
  return (
    <span className={s.rowText}>
      <PanelCaption panel={panel} labels={labels} />
      {panel.description && (
        <Text role="caption" color="muted">
          {panel.description}
        </Text>
      )}
      {sized && (
        <span className={s.sizer} aria-hidden>
          <PanelCaption panel={panel} labels={labels} />
        </span>
      )}
    </span>
  )
}

/** `list-detail` — a list beside the active panel; on a narrow set, a list/detail stack. */
export function ListDetailView(props: BuiltInViewProps) {
  return props.compact ? <CompactListDetail {...props} /> : <RegularListDetail {...props} />
}

function RegularListDetail({ model, labels, keepMounted, options, ariaLabel }: BuiltInViewProps) {
  const width = options['list-detail']?.listWidth ?? 'md'
  return (
    <RadixTabs.Root
      orientation="vertical"
      value={model.active ?? undefined}
      onValueChange={(id) => model.setActive(id)}
      className={s.regular.root}
    >
      <RadixTabs.List className={s.regular.list[width]} aria-label={ariaLabel}>
        {model.panels.map((panel) => (
          <RadixTabs.Trigger
            key={panel.id}
            value={panel.id}
            disabled={panel.disabled}
            className={s.row}
            {...tourAnchor.panel(panel.id)}
          >
            <RowText panel={panel} labels={labels} sized />
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {model.panels.map((panel) => (
        <RadixTabs.Content
          key={panel.id}
          value={panel.id}
          className={s.regular.content}
          {...keepMountedProps(keepMounted, panel.id !== model.active)}
        >
          {panel.body}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  )
}

function CompactListDetail({ model, labels, headingLevel, idFor, ariaLabel }: BuiltInViewProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const leftRef = useRef<string | null>(null)
  const firstRef = useRef(true)
  const showDetail = model.explicit && model.active !== null
  const panel = showDetail ? model.panels.find((p) => p.id === model.active) : undefined

  // Focus follows the stack: the heading when a detail opens, the row just left when the list returns.
  useLayoutEffect(() => {
    if (firstRef.current) {
      firstRef.current = false
      return
    }
    if (showDetail) rootRef.current?.querySelector<HTMLElement>('[data-part="heading"]')?.focus()
    else if (leftRef.current) {
      rootRef.current?.querySelector<HTMLElement>(`[data-panel-id="${CSS.escape(leftRef.current)}"]`)?.focus()
    }
  }, [showDetail])

  if (panel) {
    const Tag = headingTag(headingLevel)
    return (
      <div ref={rootRef} className={s.compact.detail} data-part="detail">
        <div className={s.compact.header}>
          <IconButton
            icon={ChevronLeft}
            aria-label={labels.back}
            onClick={() => {
              leftRef.current = panel.id
              model.clear()
            }}
          />
          <Heading
            as={Tag}
            role="heading"
            tabIndex={-1}
            id={`${idFor(panel.id)}-h`}
            data-part="heading"
            className={s.compact.heading}
          >
            {panel.title}
          </Heading>
        </div>
        <section aria-labelledby={`${idFor(panel.id)}-h`}>{panel.body}</section>
      </div>
    )
  }

  return (
    <div ref={rootRef} data-part="list">
      <ul className={s.compact.list} aria-label={ariaLabel}>
        {model.panels.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={s.row}
              data-panel-id={p.id}
              {...tourAnchor.panel(p.id)}
              disabled={p.disabled}
              onClick={() => model.setActive(p.id)}
            >
              <RowText panel={p} labels={labels} />
              <span className={s.chevron}>
                <Icon icon={ChevronRight} size="md" aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
