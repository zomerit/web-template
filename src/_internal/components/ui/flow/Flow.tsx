import { Automation, DeleteSweep } from '@internal/ui/icons'
import { useEffect, useRef } from 'react'
import { Icon } from '../Icon'
import { ScrollArea } from '../ScrollArea'
import { Spinner } from '../Spinner'
import { Text } from '../typography/Text'
import { StepCard, type StepCardHandlers } from './StepCard'
import { StepConnector } from './StepConnector'
import { type FlowStep } from './types'
const s = {
  shell: 'relative flex-1 min-h-0',
  root: 'h-full bg-muted',
  // Generous bottom padding so the active step can scroll to the vertical centre.
  stream: 'flex flex-col items-center gap-0 px-4 pt-8 pb-[45vh] mx-auto w-full max-w-[560px]',
  wrap: 'w-full flex flex-col items-center',
  // The working tail (RFC 0024 §12.1 R3): a pulsing dot marking the next step
  // forming, shown whenever the turn runs with no active box on screen.
  tail: 'flex flex-col items-center',
  tailDot: 'size-2.5 rounded-full bg-primary animate-pulse',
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

type FlowProps = StepCardHandlers & {
  steps: FlowStep[]
  /**
   * A turn is in flight — keeps a progress indicator visible even between
   * boxes (the working tail) and before the first step arrives (R3).
   */
  working?: boolean
  /** When provided, renders a floating Clear button that resets the stream. */
  onClear?: () => void
}

/** The Flow primitive (RFC 0024 §12): a top-down stream of step boxes joined by arrows. */
export function Flow({
  steps,
  working = false,
  onAnswerQuestion,
  onSubmitForm,
  onEditStep,
  onClear,
  onLinkClick,
  onOpenPreview,
  onAnswerBriefDecision,
  onConfirmBrief,
  onDiscardBrief,
  onForwardBrief,
}: FlowProps) {
  const ordered = [...steps].sort((a, b) => a.order - b.order)
  const handlers: StepCardHandlers = {
    onAnswerQuestion,
    onSubmitForm,
    onEditStep,
    onLinkClick,
    onOpenPreview,
    onAnswerBriefDecision,
    onConfirmBrief,
    onDiscardBrief,
    onForwardBrief,
  }

  // The active focus — the box we keep centred as the run advances.
  const activeStep = [...ordered].reverse().find((st) => st.status === 'active' || st.status === 'blocked')
  const activeId = activeStep?.id ?? ordered[ordered.length - 1]?.id ?? null

  // Between boxes the turn still runs — show the tail so exactly one live
  // indicator is always on screen (the active card's bar, or this).
  const showTail = working && !activeStep

  const activeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [activeId, ordered.length])

  const clearButton = onClear && ordered.length > 0 && (
    <button type="button" className={s.clear} onClick={onClear} title="Clear flow" aria-label="Clear flow">
      <Icon icon={DeleteSweep} size="md" />
    </button>
  )

  if (ordered.length === 0) {
    return (
      <div className={s.shell}>
        <div className={s.root}>
          <div className={s.empty.root}>
            {working ? (
              <>
                <Spinner size="md" />
                <Text role="label" as="div" className={s.empty.title}>
                  The Agent is working…
                </Text>
              </>
            ) : (
              <>
                <span className={s.empty.icon}>
                  <Icon icon={Automation} size="md" />
                </span>
                <Text role="label" as="div" className={s.empty.title}>
                  Ready when you are
                </Text>
                <Text weight="normal" role="label" as="div" className={s.empty.sub}>
                  Describe what you want below — the Agent's work shows up here, step by step.
                </Text>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={s.shell}>
      <ScrollArea className={s.root} scrollbar="always">
        <div className={s.stream}>
          {ordered.map((step, i) => (
            <div key={step.id} ref={!showTail && step.id === activeId ? activeRef : undefined} className={s.wrap}>
              {i > 0 && <StepConnector dim={step.status === 'anticipated' || step.status === 'planned'} />}
              <StepCard step={step} handlers={handlers} />
            </div>
          ))}
          {showTail && (
            <div className={s.tail} ref={activeRef} aria-label="The Agent is working">
              <StepConnector dim />
              <span className={s.tailDot} />
            </div>
          )}
        </div>
      </ScrollArea>
      {clearButton}
    </div>
  )
}
