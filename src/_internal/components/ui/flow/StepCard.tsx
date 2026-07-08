import { Check, Edit } from '@internal/ui/icons'
import { cn } from '../../../lib'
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
}

const TINT_SURFACE: Record<string, string> = {
  orange: 'bg-orange-50 border-orange-200 dark:bg-orange-950/20 dark:border-orange-800',
  green: 'bg-success-subtle border-success-border',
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
  },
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
          <Markdown content={step.content} className={s.markdown} />
        </Box>
      )}

      {step.kind === 'task' && step.body && (
        <Box
          mt="3"
          className={cn(s.task.body, step.status === 'active' && 'stream-soft-edge')}
          onClick={handleBodyClick}
        >
          <Markdown content={step.body} />
        </Box>
      )}

      {step.kind === 'task' && typeof step.progress === 'number' && (
        <Box mt="3" className={s.task.track}>
          <div className={s.task.bar} style={{ width: `${step.progress}%` }} />
        </Box>
      )}

      {step.kind === 'form' && step.body && (
        <Box mt="3" className={s.task.body}>
          <Markdown content={step.body} />
        </Box>
      )}

      {step.kind === 'form' && <FormBody step={step} handlers={handlers} />}

      {step.status === 'active' && (
        <span className={s.working} aria-hidden>
          <span className="flow-working-comet" />
          <span className="flow-working-comet flow-working-comet-echo" />
        </span>
      )}
    </div>
  )
}
