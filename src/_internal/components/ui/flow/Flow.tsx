import { Automation, DeleteSweep, type AppIcon } from '@internal/ui/icons'
import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from '../Icon'
import { ScrollArea } from '../ScrollArea'
import { Spinner } from '../Spinner'
import { Text } from '../typography/Text'
import { StepCard, type StepCardHandlers } from './StepCard'
import { StepConnector } from './StepConnector'
import { type FlowStep, type StepContent, type StepRenderers } from './types'

const s = {
  shell: 'relative flex-1 min-h-0',
  root: 'h-full bg-muted',
  // Generous bottom padding so the active step can scroll to the vertical centre.
  // Wide enough for a blocked step's full-width card; every other box keeps its own narrower
  // max width and stays centred in the column.
  stream: 'flex flex-col items-center gap-0 px-4 pt-8 pb-[45vh] mx-auto w-full max-w-[760px]',
  wrap: 'w-full flex flex-col items-center',
  // The working tail (RFC 0024 §12.1 R3): a pulsing dot marking the next step
  // forming, shown whenever the run is in flight with no active box on screen.
  tail: 'flex flex-col items-center',
  tailDot: 'size-2.5 rounded-full bg-primary animate-pulse',
  // The turn footer (RFC 0024 R7) — an invitation, not a record: it sits in the
  // stream's column but wears none of a step card's chrome, and no connector
  // joins it to the box above.
  footer: 'w-full max-w-[480px] mt-4',
  // Big floating action button, bottom-left of the stream — clears the flow.
  clear:
    'absolute bottom-4 left-4 z-10 flex items-center justify-center w-12 h-12 rounded-full bg-surface border border-border text-muted-foreground shadow-lg hover:text-destructive hover:border-destructive-border transition-colors cursor-pointer',
  empty: {
    root: 'flex flex-col items-center justify-center h-full gap-3 px-8 text-center',
    icon: 'flex items-center justify-center w-12 h-12 rounded-2xl bg-surface border border-border text-muted-foreground shadow-sm',
    title: 'font-semibold text-foreground',
    sub: 'text-muted-foreground max-w-[320px]',
  },
}

/** Copy for the placeholder shown before a flow has any steps — all app-owned. */
export type FlowEmptyState = {
  icon?: AppIcon
  title?: string
  description?: string
  /** Shown instead of `title` while `working` and no step has arrived yet. */
  workingTitle?: string
}

const EMPTY_DEFAULTS: Required<Omit<FlowEmptyState, 'description'>> & { description?: string } = {
  icon: Automation,
  title: 'Nothing here yet',
  workingTitle: 'Working…',
  description: undefined,
}

type FlowProps<Extra extends StepContent> = StepCardHandlers & {
  steps: FlowStep<Extra>[]
  /** Body renderers for the app's own step kinds (RFC 0024 §6 — the open registry). */
  renderers?: StepRenderers<Extra>
  /** `tint` name → Tailwind surface classes for step cards that carry a tint. */
  tints?: Record<string, string>
  /**
   * The run is in flight — keeps a progress indicator visible even between
   * boxes (the working tail) and before the first step arrives (R3).
   */
  working?: boolean
  /** When provided, renders a floating Clear button that resets the stream. */
  onClear?: () => void
  /**
   * Steps that are being removed (an undo in flight) — rendered with a dashed
   * outline until the server confirms and they drop out of the stream.
   */
  removingStepIds?: string[]
  /** Placeholder copy for the no-steps state; the kit's defaults are neutral. */
  empty?: FlowEmptyState
  /**
   * An app-owned node rendered after the last step — the turn footer (RFC 0024
   * R7). It is not a step: no card chrome, no connector, never persisted, and
   * it never appears while the run is in flight.
   */
  footer?: ReactNode
  /**
   * An app-owned blank canvas, rendered instead of the kit's placeholder (and
   * instead of the working spinner — the node is given the whole no-steps state,
   * so the app decides what its `working` variant looks like).
   */
  emptyContent?: ReactNode
}

/** The Flow primitive (RFC 0024 §12): a top-down stream of step boxes joined by arrows. */
export function Flow<Extra extends StepContent = never>({
  steps,
  renderers,
  tints,
  working = false,
  onAnswerQuestion,
  onSubmitForm,
  onEditStep,
  onClear,
  removingStepIds,
  onLinkClick,
  empty,
  emptyContent,
  footer,
}: FlowProps<Extra>) {
  const ordered = [...steps].sort((a, b) => a.order - b.order)
  const removing = new Set(removingStepIds ?? [])
  const handlers: StepCardHandlers = { onAnswerQuestion, onSubmitForm, onEditStep, onLinkClick }
  const placeholder = { ...EMPTY_DEFAULTS, ...empty }

  // The active focus — the box we keep centred as the run advances.
  const activeStep = [...ordered].reverse().find((st) => st.status === 'active' || st.status === 'blocked')
  const activeId = activeStep?.id ?? ordered[ordered.length - 1]?.id ?? null

  // Between boxes the run still goes on — show the tail so exactly one live
  // indicator is always on screen (the active card's bar, or this).
  const showTail = working && !activeStep

  const activeRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  // Whether to keep following the run. A reader who scrolls back up the stream
  // is reading something, and re-centring the next box on top of them is the
  // stream yanking itself out from under them — so follow only while they are
  // still down at the live end, and pick it up again when they return there.
  const followRef = useRef(true)

  useEffect(() => {
    if (!followRef.current) return
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [activeId, ordered.length])

  // A centred active box sits within roughly a viewport of the end (the stream's
  // deep bottom padding is what it scrolls into), so "still at the live end" is
  // measured generously rather than as a hard bottom.
  const hasSteps = ordered.length > 0
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onScroll = () => {
      followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < el.clientHeight
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [hasSteps])

  const clearButton = onClear && ordered.length > 0 && (
    <button type="button" className={s.clear} onClick={onClear} title="Clear flow" aria-label="Clear flow">
      <Icon icon={DeleteSweep} size="md" />
    </button>
  )

  if (ordered.length === 0) {
    return (
      <div className={s.shell}>
        <div className={s.root}>
          {emptyContent ?? (
            <div className={s.empty.root}>
              {working ? (
                <>
                  <Spinner size="md" />
                  <Text role="label" as="div" className={s.empty.title}>
                    {placeholder.workingTitle}
                  </Text>
                </>
              ) : (
                <>
                  <span className={s.empty.icon}>
                    <Icon icon={placeholder.icon} size="md" />
                  </span>
                  <Text role="label" as="div" className={s.empty.title}>
                    {placeholder.title}
                  </Text>
                  {placeholder.description && (
                    <Text weight="normal" role="label" as="div" className={s.empty.sub}>
                      {placeholder.description}
                    </Text>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={s.shell} data-component="Flow">
      <ScrollArea className={s.root} scrollbar="always" viewportRef={viewportRef}>
        <div className={s.stream}>
          {ordered.map((step, i) => (
            <div key={step.id} ref={!showTail && step.id === activeId ? activeRef : undefined} className={s.wrap}>
              {i > 0 && (
                <StepConnector
                  dim={step.status === 'anticipated' || step.status === 'planned' || removing.has(step.id)}
                />
              )}
              <StepCard
                step={step}
                handlers={handlers}
                renderers={renderers}
                tints={tints}
                removing={removing.has(step.id)}
              />
            </div>
          ))}
          {showTail && (
            <div className={s.tail} ref={activeRef} aria-label={placeholder.workingTitle}>
              <StepConnector dim />
              <span className={s.tailDot} />
            </div>
          )}
          {footer && !working && (
            <div className={s.footer} data-part="footer">
              {footer}
            </div>
          )}
        </div>
      </ScrollArea>
      {clearButton}
    </div>
  )
}
