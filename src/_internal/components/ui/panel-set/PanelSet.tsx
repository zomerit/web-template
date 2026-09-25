import { createElement, useId, useRef } from 'react'
import type { ComponentType } from 'react'
import { cn, useLayoutClass } from '@internal/lib'
import { COLUMN_GAP_PX, COLUMN_PX, COMPACT_BELOW, CUSTOM_COMPACT_BELOW, DEFAULT_LABELS } from './constants'
import { PanelSetContext } from './PanelSetContext'
import { readPanels } from './read-panels'
import { resolveView } from './resolve-view'
import type { PanelSetLabels, PanelSetProps, PanelViewName, PanelViewOptions, PanelViewProps } from './types'
import { useBreakpoint } from './use-breakpoint'
import { useCompact } from './use-compact'
import { usePanelSetModel } from './use-panel-set-model'
import type { Binding } from './use-panel-set-model'
import { useUrlPanel } from './use-url-panel'
import { AccordionHorizontalView } from './views/AccordionHorizontalView'
import { AccordionView } from './views/AccordionView'
import { ColumnsView } from './views/ColumnsView'
import { DocumentView } from './views/DocumentView'
import { ListDetailView } from './views/ListDetailView'
import { TabsView } from './views/TabsView'
import { TimelineView } from './views/TimelineView'
import type { BuiltInViewProps } from './views/view-props'
import { WizardView } from './views/WizardView'

const VIEWS: Record<PanelViewName, ComponentType<BuiltInViewProps>> = {
  tabs: TabsView,
  'list-detail': ListDetailView,
  accordion: AccordionView,
  'accordion-horizontal': AccordionHorizontalView,
  document: DocumentView,
  wizard: WizardView,
  timeline: TimelineView,
  columns: ColumnsView,
}

const s = {
  root: 'min-w-0',
}

/** The width below which the requested view draws its compact presentation (RFC 0098 §8). */
function compactBelow(view: PanelViewName | ComponentType<PanelViewProps>, options: PanelViewOptions): number {
  if (typeof view !== 'string') return CUSTOM_COMPACT_BELOW
  if (view === 'columns') return 2 * COLUMN_PX[options.columns?.columnWidth ?? 'md'] + COLUMN_GAP_PX
  return COMPACT_BELOW[view]
}

/**
 * One set of titled panels, drawn as tabs, a list with a detail, an accordion (vertical or
 * horizontal), one page with a table of contents, a wizard, a timeline or columns — or a custom
 * view — picked by `view` (RFC 0098). Every view has a compact form for narrow widths.
 *
 * ```tsx
 * <PanelSet view={{ initial: 'accordion', md: 'tabs' }} syncUrl>
 *   <Panel id="profile" title="Profile">…</Panel>
 *   <Panel id="billing" title="Billing" badge={2}>…</Panel>
 * </PanelSet>
 * ```
 */
export function PanelSet(props: PanelSetProps) {
  return props.syncUrl ? <UrlPanelSet {...props} /> : <PanelSetCore {...props} binding={null} />
}

/** The `syncUrl` branch — the only place that needs a router. */
function UrlPanelSet(props: PanelSetProps) {
  const config = typeof props.syncUrl === 'object' ? props.syncUrl : {}
  const binding = useUrlPanel(config.param ?? 'panel', config.history ?? 'replace')
  if (import.meta.env.DEV && props.value !== undefined) {
    console.warn('<PanelSet>: syncUrl and value are both set; the URL wins')
  }
  return <PanelSetCore {...props} binding={binding} />
}

function PanelSetCore({
  view,
  value,
  defaultValue,
  onValueChange,
  options = {},
  keepMounted = false,
  headingLevel = 2,
  labels: labelOverrides,
  className,
  children,
  binding,
  'aria-label': ariaLabel,
}: PanelSetProps & { binding: Binding | null }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const baseId = useId()
  const panels = readPanels(children)
  const requestedView = resolveView(view, useBreakpoint())
  const viewportCompact = useLayoutClass().widthClass === 'compact'
  const compact = useCompact(rootRef, compactBelow(requestedView, options), viewportCompact)

  // `accordion-horizontal` is the one view whose compact form is another view.
  const effective: PanelViewName | 'custom' =
    typeof requestedView !== 'string'
      ? 'custom'
      : requestedView === 'accordion-horizontal' && compact
        ? 'accordion'
        : requestedView

  const model = usePanelSetModel({
    panels,
    binding,
    value,
    defaultValue,
    onValueChange,
    linear: effective === 'wizard' && options.wizard?.linear !== false,
    multipleOpen: options.accordion?.multiple === true,
    wizard: options.wizard,
    accordion: options.accordion,
  })

  const { status: statusOverrides, ...rest } = labelOverrides ?? {}
  const labels: PanelSetLabels = {
    ...DEFAULT_LABELS,
    ...rest,
    status: { ...DEFAULT_LABELS.status, ...statusOverrides },
  }
  const idFor = (id: string) => `${baseId}-${id.replace(/[^A-Za-z0-9_-]/g, '-')}`
  const viewProps: PanelViewProps = {
    model,
    compact: compact === true,
    labels,
    headingLevel,
    keepMounted,
    idFor,
    ariaLabel,
  }

  let body = null
  // Nothing renders until the set knows its width (before paint), so bodies mount once, in the
  // right presentation.
  if (compact !== null && model.panels.length > 0) {
    body =
      typeof requestedView === 'string'
        ? createElement(VIEWS[effective as PanelViewName], { ...viewProps, options })
        : createElement(requestedView, viewProps)
  }

  return (
    <div
      ref={rootRef}
      className={cn(s.root, className)}
      data-component="PanelSet"
      data-view={effective}
      data-part={compact ? 'compact' : 'regular'}
    >
      <PanelSetContext value={model}>{body}</PanelSetContext>
    </div>
  )
}
