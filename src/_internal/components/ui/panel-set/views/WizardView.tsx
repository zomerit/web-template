import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@internal/lib'
import { Button } from '../../Button'
import { Icon } from '../../Icon'
import { ChevronRight } from '../../icons'
import { Progress } from '../../Progress'
import { Spinner } from '../../Spinner'
import { Heading } from '../../typography/Heading'
import { Text } from '../../typography/Text'
import { StatusGlyph } from '../StatusGlyph'
import { useBackdropColor } from '../use-backdrop-color'
import type { PanelDef, PanelSetLabels, PanelSetModel, PanelStatus } from '../types'
import { headingTag } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  root: {
    regular: 'flex min-w-0 items-start gap-8',
    compact: 'flex min-w-0 flex-col gap-4',
  },
  steps: {
    list: {
      regular: 'flex w-56 shrink-0 flex-col gap-1',
      compact: 'flex min-w-0 flex-col gap-1 rounded-md border border-border p-1',
    },
    button:
      'flex w-full min-w-0 items-start gap-3 rounded-md px-2 py-2 text-start cursor-pointer outline-none transition-colors duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:min-h-11 aria-[current=step]:bg-muted disabled:cursor-default disabled:hover:bg-transparent',
    bubble: (current: boolean) =>
      cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums',
        current ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'
      ),
    text: 'flex min-w-0 flex-col gap-0.5 pt-0.5',
    title: (reachable: boolean) => cn('text-sm font-medium', reachable ? 'text-foreground' : 'text-subtle-foreground'),
  },
  step: 'flex min-w-0 flex-1 flex-col gap-4',
  header: 'flex min-w-0 flex-col gap-1',
  heading: 'outline-none',
  compactHead: 'flex flex-col gap-2',
  toggle:
    'flex w-fit items-center gap-1 rounded-sm cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
  chevron: (open: boolean) => cn('text-muted-foreground transition-transform duration-fast', open && 'rotate-90'),
  footer: {
    regular: 'flex items-center justify-between gap-3 pt-2',
    compact:
      'sticky z-raised flex items-center justify-between gap-3 border-t border-border py-3 [bottom:calc(var(--content-bottom-inset,0px)+var(--bottom-action-bar-height,0px))]',
  },
  back: (hidden: boolean) => (hidden ? 'invisible' : undefined),
}

function stepStatus(panel: PanelDef, model: PanelSetModel): PanelStatus | undefined {
  if (panel.status) return panel.status
  if (panel.id !== model.active && model.passed.includes(panel.id)) return 'complete'
  return undefined
}

function StepList({
  model,
  labels,
  ariaLabel,
  compact = false,
  id,
  onPick,
}: {
  model: PanelSetModel
  labels: PanelSetLabels
  ariaLabel?: string
  compact?: boolean
  id?: string
  onPick?: () => void
}) {
  return (
    <ol
      id={id}
      aria-label={ariaLabel ?? labels.steps}
      className={compact ? s.steps.list.compact : s.steps.list.regular}
      data-part="steps"
    >
      {model.panels.map((panel) => {
        const current = panel.id === model.active
        const reachable = model.isReachable(panel.id)
        const status = stepStatus(panel, model)
        return (
          <li key={panel.id}>
            <button
              type="button"
              className={s.steps.button}
              {...tourAnchor.panel(panel.id)}
              disabled={!reachable || model.busy}
              aria-current={current ? 'step' : undefined}
              onClick={() => {
                model.setActive(panel.id)
                onPick?.()
              }}
            >
              <span className={s.steps.bubble(current && !status)} aria-hidden={status ? undefined : true}>
                {status ? <StatusGlyph status={status} label={labels.status[status]} /> : panel.index + 1}
              </span>
              <span className={s.steps.text}>
                <span className={s.steps.title(reachable)}>{panel.caption ?? panel.title}</span>
                {panel.description && (
                  <Text role="caption" color="muted">
                    {panel.description}
                  </Text>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * `wizard` — one step at a time with Back / Next; a step list beside it, or, when narrow, a
 * "Step 2 of 5" toggle that opens the step list above the step.
 */
export function WizardView({ model, compact, labels, headingLevel, idFor, options, ariaLabel }: BuiltInViewProps) {
  const firstRef = useRef(true)
  const footerRef = useRef<HTMLDivElement>(null)
  const backdrop = useBackdropColor(footerRef)
  const stepsId = useId()
  const [stepsOpen, setStepsOpen] = useState(false)
  const panel = model.panels.find((p) => p.id === model.active)

  // Focus the new step's heading when the step changes — not on first render.
  const focusHeading = useEffectEvent(() => {
    if (model.active) document.getElementById(`${idFor(model.active)}-h`)?.focus()
  })
  useLayoutEffect(() => {
    if (firstRef.current) {
      firstRef.current = false
      return
    }
    focusHeading()
  }, [model.active])

  if (!panel) return null
  const total = model.panels.length
  // The last *enabled* step finishes: a disabled step after it can never be reached.
  const isLast = !model.panels.slice(panel.index + 1).some((p) => !p.disabled)
  const isFirst = model.panels.slice(0, panel.index).every((p) => p.disabled)
  const footer = options.wizard?.footer !== false
  const nextLabel = isLast ? (options.wizard?.finishLabel ?? labels.finish) : labels.next
  const Tag = headingTag(headingLevel)
  const headingId = `${idFor(panel.id)}-h`

  const step = (
    <section className={s.step} aria-labelledby={headingId} data-part="step">
      {compact && (
        <div className={s.compactHead}>
          <button
            type="button"
            className={s.toggle}
            aria-expanded={stepsOpen}
            aria-controls={stepsOpen ? stepsId : undefined}
            onClick={() => setStepsOpen((open) => !open)}
            data-part="steps-toggle"
          >
            <Text role="caption" color="muted">
              {labels.stepOf(panel.index + 1, total)}
            </Text>
            <Icon icon={ChevronRight} size="sm" className={s.chevron(stepsOpen)} aria-hidden />
          </button>
          <Progress
            value={((panel.index + 1) / total) * 100}
            size="sm"
            aria-label={labels.stepOf(panel.index + 1, total)}
          />
          {stepsOpen && (
            <StepList
              model={model}
              labels={labels}
              ariaLabel={ariaLabel}
              compact
              id={stepsId}
              onPick={() => setStepsOpen(false)}
            />
          )}
        </div>
      )}
      <div className={s.header}>
        <Heading as={Tag} role="heading" id={headingId} tabIndex={-1} className={s.heading}>
          {panel.caption ?? panel.title}
        </Heading>
        {panel.description && <Text color="muted">{panel.description}</Text>}
      </div>
      {panel.body}
      {footer && (
        <div
          ref={footerRef}
          className={compact ? s.footer.compact : s.footer.regular}
          style={compact ? { backgroundColor: backdrop } : undefined}
          data-part="footer"
        >
          <Button variant="outline" className={s.back(isFirst)} disabled={model.busy} onClick={model.back}>
            {labels.back}
          </Button>
          <Button variant="solid" disabled={panel.canAdvance === false || model.busy} onClick={() => void model.next()}>
            {model.busy && <Spinner size="sm" />}
            {nextLabel}
          </Button>
        </div>
      )}
    </section>
  )

  if (compact) return <div className={s.root.compact}>{step}</div>
  return (
    <div className={s.root.regular}>
      <StepList model={model} labels={labels} ariaLabel={ariaLabel} />
      {step}
    </div>
  )
}
