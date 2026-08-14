import { useEffect, useRef, useState } from 'react'
import { Check, Edit, OpenInNew } from '@internal/ui/icons'
import { cn } from '../../../lib'
import { AttachmentChips } from '../AttachmentChips'
import { Icon } from '../Icon'
import { Box } from '../layout/Box'
import { Flex } from '../layout/Flex'
import { Markdown } from '../Markdown'
import { Text } from '../typography/Text'
import { STATUS_RING, stepSurface } from './constants'
import { type FlowQuestion, type FlowStep } from './types'
/** Callbacks the consuming app wires up for interactive `form` steps. */
export type StepCardHandlers = {
  onAnswerQuestion: (stepId: string, questionId: string, answer: string) => void
  onSubmitForm: (stepId: string) => void
  onEditStep?: (stepId: string) => void
  /** Handle internal link clicks in the step body (e.g. navigate to /code?path=…). */
  onLinkClick?: (href: string) => void
  /** When provided, a completed preview step shows a "Preview" button that calls this. */
  onOpenPreview?: () => void
  /** RFC 0071 — record an answer on a decision inside a proposed brief step. */
  onAnswerBriefDecision?: (stepId: string, decisionId: string, option: number) => void
  /** RFC 0071 §6 — confirm a brief (any mix of explicit answers and defaults). */
  onConfirmBrief?: (stepId: string) => void
  /** RFC 0071 §6 — discard an exploratory proposed brief. */
  onDiscardBrief?: (stepId: string) => void
  /** RFC 0071 §6 — forward the brief (or one decision) to an expert. */
  onForwardBrief?: (stepId: string) => void
}

const TINT_SURFACE: Record<string, string> = {
  // 'orange' is the persisted tint value for the "You asked" prompt card; it
  // renders as a neutral gray distinct from the plain step surfaces.
  orange: 'bg-zinc-100 border-zinc-300 dark:bg-zinc-800/80 dark:border-zinc-600',
  // Explicit dark values: the success-subtle token (emerald-950) is nearly
  // invisible against the dark canvas, so the card gets a brighter wash there.
  green: 'bg-success-subtle border-success-border dark:bg-emerald-900/50 dark:border-emerald-700',
}

const s = {
  root: (status: FlowStep['status'], tint?: string) =>
    cn(
      'group relative w-full max-w-[480px] rounded-2xl border px-5 py-4 shadow-sm transition-colors flow-step-pop',
      status === 'active' && 'overflow-hidden',
      tint ? (TINT_SURFACE[tint] ?? stepSurface(status)) : stepSurface(status),
      STATUS_RING[status]
    ),
  working: 'absolute bottom-0 inset-x-0 h-[3px]',
  title: 'text-foreground truncate',
  editBtn:
    'opacity-0 group-hover:opacity-100 flex items-center justify-center shrink-0 w-7 h-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer',
  markdown: 'text-sm text-foreground leading-relaxed [&>ul]:pl-0',
  task: {
    track: 'h-1.5 w-full rounded-full bg-muted overflow-hidden',
    bar: 'h-full rounded-full bg-primary transition-[width] duration-500',
    body: "text-sm text-foreground leading-relaxed [&_ul]:list-none [&_ul]:pl-0 [&_ul]:space-y-1 [&_ul_ul]:mt-1 [&_ul_ul]:pl-1 [&_li]:relative [&_li]:pl-[18px] [&_li::before]:content-[''] [&_li::before]:absolute [&_li::before]:left-0 [&_li::before]:top-[6px] [&_li::before]:size-[10px] [&_li::before]:rounded-full [&_li::before]:border-[1.5px] [&_li::before]:border-muted-foreground",
    scrollWrap: 'relative',
    // The mask fades the clipped first line into transparency instead of
    // hard-cutting it (an overlay shadow can't hide the text underneath).
    // The mask is animated via --scroll-fade so toggling it doesn't pop.
    scroller: (scrolled: boolean) =>
      cn(
        'max-h-[6.75rem] overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        'transition-[--scroll-fade] duration-300 [mask-image:linear-gradient(to_bottom,transparent_0,black_var(--scroll-fade))]',
        scrolled ? '[--scroll-fade:1.75rem]' : '[--scroll-fade:0rem]'
      ),
  },
  previewBtn:
    'inline-flex items-center gap-1.5 self-start rounded-lg bg-primary text-primary-foreground text-[13px] font-medium px-3.5 py-2 hover:opacity-90 transition-opacity cursor-pointer',
  form: {
    qLabel: 'font-medium text-foreground',
    input:
      'w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-foreground placeholder:text-subtle-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/30',
    inputNumber: 'max-w-[100px]',
    optionsRow: 'flex flex-wrap gap-2',
    optionsCol: 'flex flex-col gap-1.5',
    pill: (selected: boolean) =>
      cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] transition-colors cursor-pointer',
        selected
          ? 'border-primary bg-primary text-primary-foreground font-medium'
          : 'border-border bg-surface text-foreground hover:border-primary/50 hover:bg-muted'
      ),
    option: (selected: boolean) =>
      cn(
        'flex w-full items-center gap-2.5 text-left rounded-lg border px-3 py-2 text-[13px] transition-colors cursor-pointer',
        selected
          ? 'border-primary bg-primary/10 text-foreground font-medium'
          : 'border-border bg-surface text-foreground hover:border-primary/50 hover:bg-muted'
      ),
    indicator: (selected: boolean, multi: boolean) =>
      cn(
        'flex items-center justify-center shrink-0 size-4 border transition-colors',
        multi ? 'rounded' : 'rounded-full',
        selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface'
      ),
    submit:
      'self-start rounded-lg bg-primary text-primary-foreground text-[13px] font-medium px-3.5 py-2 hover:opacity-90 transition-opacity cursor-pointer',
    answerLabel: 'font-medium uppercase tracking-[0.5px] text-subtle-foreground',
    answerValue: 'font-semibold text-foreground',
  },
  brief: {
    summary: 'text-sm text-foreground leading-relaxed',
    decision: (oneWay: boolean) =>
      cn(
        'flex flex-col gap-2 rounded-lg border px-3 py-2.5',
        oneWay ? 'border-warning-border bg-warning-subtle' : 'border-border'
      ),
    question: 'font-medium text-foreground text-[13px]',
    oneWayTag:
      'inline-flex w-fit items-center rounded-full bg-warning px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.5px] text-warning-foreground',
    optionRow: 'flex flex-col gap-1.5',
    option: (selected: boolean, recommended: boolean) =>
      cn(
        'flex w-full items-start gap-2.5 text-left rounded-lg border px-3 py-2 text-[13px] transition-colors cursor-pointer',
        selected
          ? 'border-primary bg-primary/10 text-foreground font-medium'
          : 'border-border bg-surface text-foreground hover:border-primary/50 hover:bg-muted',
        recommended && !selected && 'border-primary/30'
      ),
    consequence: 'text-[12px] text-muted-foreground',
    badge: 'text-[10px] font-medium uppercase tracking-[0.5px] text-muted-foreground',
    actions: 'flex items-center gap-2 pt-1',
    confirmBtn:
      'rounded-lg bg-primary text-primary-foreground text-[13px] font-medium px-3.5 py-2 hover:opacity-90 transition-opacity cursor-pointer',
    secondaryBtn:
      'rounded-lg border border-border bg-surface text-foreground text-[13px] font-medium px-3.5 py-2 hover:bg-muted transition-colors cursor-pointer',
  },
}

/**
 * Height-clamped body for task steps (~4 text lines). New rows animate-scroll
 * into view at the bottom (instant on first mount, so settled cards restored
 * from a saved flow don't animate); the scrollbar is hidden and a top shadow
 * ribbon signals that earlier rows are above the fold.
 */
function AutoScrollBody({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const scrollToEnd = (behavior: ScrollBehavior) => el.scrollTo({ top: el.scrollHeight, behavior })
    scrollToEnd('instant')
    const observer = new MutationObserver(() => scrollToEnd('smooth'))
    observer.observe(el, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])

  return (
    <div className={s.task.scrollWrap}>
      <div ref={ref} className={s.task.scroller(scrolled)} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 2)}>
        {children}
      </div>
    </div>
  )
}

/** Parse a multiselect answer (JSON string array) defensively. */
function multiselectValues(answer: string | undefined): string[] {
  if (!answer) return []
  try {
    const parsed: unknown = JSON.parse(answer)
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

function resolveAnswerLabel(q: FlowQuestion): string {
  if (!q.answer) return '—'
  if (q.type === 'multiselect') {
    try {
      const vals: string[] = JSON.parse(q.answer)
      const labels = vals.map((v) => q.options?.find((o) => o.value === v)?.label ?? v)
      return labels.join(', ') || '—'
    } catch {
      return q.answer
    }
  }
  if (q.type === 'select') {
    return q.options?.find((o) => o.value === q.answer)?.label ?? q.answer
  }
  return q.answer
}

/** Short option sets (Yes/No, tiers, …) read best as a compact pill row; long ones as a stacked list. */
function isCompactOptions(options: { label: string }[]): boolean {
  return options.length <= 5 && options.every((o) => o.label.length <= 20)
}

function OptionGroup({
  question: q,
  multi,
  onToggle,
}: {
  question: FlowQuestion
  multi: boolean
  onToggle: (value: string, selected: boolean) => void
}) {
  const options = q.options ?? []
  const compact = isCompactOptions(options)
  const isSelected = (value: string) => (multi ? multiselectValues(q.answer).includes(value) : q.answer === value)

  return (
    <div
      className={compact ? s.form.optionsRow : s.form.optionsCol}
      role={multi ? 'group' : 'radiogroup'}
      aria-label={q.label}
    >
      {options.map((o) => {
        const selected = isSelected(o.value)
        return (
          <button
            key={o.value}
            type="button"
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={selected}
            className={compact ? s.form.pill(selected) : s.form.option(selected)}
            onClick={() => onToggle(o.value, selected)}
          >
            {compact ? (
              selected && <Icon icon={Check} size="xs" />
            ) : (
              <span className={s.form.indicator(selected, multi)} aria-hidden>
                {selected && <Icon icon={Check} size="xs" />}
              </span>
            )}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function FormBody({ step, handlers }: { step: Extract<FlowStep, { kind: 'form' }>; handlers: StepCardHandlers }) {
  const editable = step.status === 'blocked'
  const hasAnswers = step.questions.some((q) => q.answer)

  // Completed / in-progress: show answers as formatted text
  if (!editable && hasAnswers) {
    return (
      <Flex direction="column" gap="2" mt="3">
        {step.questions.map((q) => (
          <Flex key={q.id} direction="column" gap="1">
            <Text role="caption" as="div" className={s.form.answerLabel}>
              {q.label}
            </Text>
            <Text role="label" as="div" className={s.form.answerValue}>
              {resolveAnswerLabel(q)}
            </Text>
          </Flex>
        ))}
      </Flex>
    )
  }

  // A blocked form with no questions is a bare confirmation gate — render just
  // the Continue button (e.g. resuming a turn that hit its step limit).
  if (!editable) return null

  return (
    <Flex direction="column" gap="3" mt="3">
      {step.questions.map((q) => (
        <Flex key={q.id} direction="column" gap="2">
          <Text role="label" className={s.form.qLabel}>
            {q.label}
          </Text>
          {q.type === 'select' && q.options ? (
            <OptionGroup
              question={q}
              multi={false}
              onToggle={(value) => handlers.onAnswerQuestion(step.id, q.id, value)}
            />
          ) : q.type === 'multiselect' && q.options ? (
            <OptionGroup
              question={q}
              multi
              onToggle={(value, selected) => {
                const vals = multiselectValues(q.answer)
                const next = selected ? vals.filter((v) => v !== value) : [...vals, value]
                handlers.onAnswerQuestion(step.id, q.id, JSON.stringify(next))
              }}
            />
          ) : (
            <input
              type={q.type === 'number' ? 'number' : 'text'}
              className={cn(s.form.input, q.type === 'number' && s.form.inputNumber)}
              placeholder={q.placeholder}
              defaultValue={q.answer}
              onChange={(e) => handlers.onAnswerQuestion(step.id, q.id, e.target.value)}
            />
          )}
        </Flex>
      ))}
      <button type="button" className={s.form.submit} onClick={() => handlers.onSubmitForm(step.id)}>
        Continue
      </button>
    </Flex>
  )
}

/** Reversibility ordering (RFC 0071 §4/§6): one-way first, then costly, then cheap. */
const REVERSIBILITY_ORDER: Record<string, number> = { 'one-way': 0, costly: 1, cheap: 2 }

function BriefBody({ step, handlers }: { step: Extract<FlowStep, { kind: 'brief' }>; handlers: StepCardHandlers }) {
  const { brief } = step
  const editable = brief.status === 'proposed'
  const decisions = [...brief.decisions].sort(
    (a, b) => REVERSIBILITY_ORDER[a.reversibility] - REVERSIBILITY_ORDER[b.reversibility]
  )
  const hasChanges = decisions.some((d) => d.answer && d.answer.by === 'user')

  return (
    <Flex direction="column" gap="3" mt="3">
      <Text role="body" as="div" className={s.brief.summary}>
        {brief.summary}
      </Text>

      {decisions.map((d) => {
        const oneWay = d.reversibility === 'one-way'
        return (
          <div key={d.id} className={s.brief.decision(oneWay)}>
            <Flex align="center" gap="2">
              <Text role="label" as="div" className={s.brief.question}>
                {d.question}
              </Text>
              {oneWay && <span className={s.brief.oneWayTag}>Hard to undo</span>}
            </Flex>

            {editable ? (
              <div className={s.brief.optionRow} role="radiogroup" aria-label={d.question}>
                {d.options.map((o, i) => {
                  const selected = (d.answer?.option ?? d.recommendation) === i
                  return (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={s.brief.option(selected, i === d.recommendation)}
                      onClick={() => handlers.onAnswerBriefDecision?.(step.id, d.id, i)}
                    >
                      <Flex direction="column" gap="0" className="min-w-0">
                        <Text role="label" as="span">
                          {o.label}
                          {i === d.recommendation && ' (recommended)'}
                        </Text>
                        <Text role="caption" as="span" className={s.brief.consequence}>
                          {o.consequence}
                        </Text>
                      </Flex>
                    </button>
                  )
                })}
              </div>
            ) : (
              d.answer && (
                <Flex direction="column" gap="0">
                  <Text role="label" as="div" className={s.form.answerValue}>
                    {d.options[d.answer.option]?.label}
                  </Text>
                  <Text role="caption" as="div" className={s.brief.badge}>
                    {d.answer.by === 'user'
                      ? 'You chose this'
                      : d.answer.by === 'expert'
                        ? 'Expert decided'
                        : 'Defaulted to recommendation'}
                  </Text>
                </Flex>
              )
            )}
          </div>
        )
      })}

      {editable && (
        <Flex className={s.brief.actions}>
          <button type="button" className={s.brief.confirmBtn} onClick={() => handlers.onConfirmBrief?.(step.id)}>
            {hasChanges ? 'Confirm' : 'Use recommendations'}
          </button>
          {handlers.onForwardBrief && (
            <button type="button" className={s.brief.secondaryBtn} onClick={() => handlers.onForwardBrief?.(step.id)}>
              Forward to expert
            </button>
          )}
          <button type="button" className={s.brief.secondaryBtn} onClick={() => handlers.onDiscardBrief?.(step.id)}>
            Discard
          </button>
        </Flex>
      )}
    </Flex>
  )
}

export function StepCard({ step, handlers }: { step: FlowStep; handlers: StepCardHandlers }) {
  const canEdit = step.status === 'complete' && !!handlers.onEditStep

  const handleBodyClick = handlers.onLinkClick
    ? (e: React.MouseEvent<HTMLDivElement>) => {
        const anchor = (e.target as HTMLElement).closest('a')
        if (!anchor) return
        const href = anchor.getAttribute('href')
        if (!href || href.startsWith('http')) return
        e.preventDefault()
        handlers.onLinkClick!(href)
      }
    : undefined

  return (
    <div className={s.root(step.status, step.tint)}>
      <Flex align="center" gap="3">
        <Box grow className="min-w-0">
          <Text role="subheading" as="div" className={s.title}>
            {step.title}
          </Text>
        </Box>
        {canEdit && (
          <button
            type="button"
            className={s.editBtn}
            onClick={() => handlers.onEditStep!(step.id)}
            title="Edit"
            aria-label="Edit step"
          >
            <Icon icon={Edit} size="sm" />
          </button>
        )}
      </Flex>

      {step.kind === 'markdown' && step.content && (
        <Box mt="3">
          <Markdown content={step.content} className={s.markdown} animate={step.streaming} />
        </Box>
      )}

      {/* What the user attached to this prompt — the same chips the composer showed. */}
      {step.kind === 'markdown' && step.attachments && step.attachments.length > 0 && (
        <Box mt="3">
          <AttachmentChips
            attachments={step.attachments.map((a) => ({
              key: a.id,
              name: a.name,
              size: a.size,
              previewUrl: a.previewUrl,
            }))}
          />
        </Box>
      )}

      {step.kind === 'task' && step.body && (
        <Box mt="3" className={s.task.body} onClick={handleBodyClick}>
          <AutoScrollBody>
            <Markdown content={step.body} animate={step.status === 'active'} />
          </AutoScrollBody>
        </Box>
      )}

      {step.kind === 'task' && typeof step.progress === 'number' && (
        <Box mt="3" className={s.task.track}>
          <div className={s.task.bar} style={{ width: `${step.progress}%` }} />
        </Box>
      )}

      {step.kind === 'task' && step.toolType === 'preview' && step.status === 'complete' && handlers.onOpenPreview && (
        <Box mt="3">
          <button type="button" className={s.previewBtn} onClick={handlers.onOpenPreview}>
            <Icon icon={OpenInNew} size="xs" />
            Preview
          </button>
        </Box>
      )}

      {step.kind === 'form' && step.body && (
        <Box mt="3" className={s.task.body}>
          <Markdown content={step.body} />
        </Box>
      )}

      {step.kind === 'form' && <FormBody step={step} handlers={handlers} />}

      {step.kind === 'brief' && <BriefBody step={step} handlers={handlers} />}

      {step.status === 'active' && (
        <span className={s.working} aria-hidden>
          <span className="flow-working-comet" />
          <span className="flow-working-comet flow-working-comet-echo" />
        </span>
      )}
    </div>
  )
}
