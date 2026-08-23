import { Check } from '@internal/ui/icons'
import { cn } from '../../../lib'
import { Icon } from '../Icon'
import { Flex } from '../layout/Flex'
import { Text } from '../typography/Text'
import { type FlowQuestion, type FlowStep } from './types'

/** Callbacks a `form` step needs from the consuming app. */
export type FormStepHandlers = {
  onAnswerQuestion?: (stepId: string, questionId: string, answer: string) => void
  onSubmitForm?: (stepId: string) => void
}

const s = {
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
    <div className={compact ? s.optionsRow : s.optionsCol} role={multi ? 'group' : 'radiogroup'} aria-label={q.label}>
      {options.map((o) => {
        const selected = isSelected(o.value)
        return (
          <button
            key={o.value}
            type="button"
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={selected}
            className={compact ? s.pill(selected) : s.option(selected)}
            onClick={() => onToggle(o.value, selected)}
          >
            {compact ? (
              selected && <Icon icon={Check} size="xs" />
            ) : (
              <span className={s.indicator(selected, multi)} aria-hidden>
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

/**
 * The `form` step body: editable while the step is blocked, a read-back of the
 * submitted answers once it has settled.
 */
export function FormStepBody({
  step,
  handlers,
}: {
  step: Extract<FlowStep, { kind: 'form' }>
  handlers: FormStepHandlers
}) {
  const editable = step.status === 'blocked'
  const hasAnswers = step.questions.some((q) => q.answer)

  // Completed / in-progress: show answers as formatted text
  if (!editable && hasAnswers) {
    return (
      <Flex direction="column" gap="2" mt="3">
        {step.questions.map((q) => (
          <Flex key={q.id} direction="column" gap="1">
            <Text role="caption" as="div" className={s.answerLabel}>
              {q.label}
            </Text>
            <Text role="label" as="div" className={s.answerValue}>
              {resolveAnswerLabel(q)}
            </Text>
          </Flex>
        ))}
      </Flex>
    )
  }

  // A blocked form with no questions is a bare confirmation gate — render just
  // the Continue button (e.g. resuming a run that hit a limit).
  if (!editable) return null

  return (
    <Flex direction="column" gap="3" mt="3">
      {step.questions.map((q) => (
        <Flex key={q.id} direction="column" gap="2">
          <Text role="label" className={s.qLabel}>
            {q.label}
          </Text>
          {q.type === 'select' && q.options ? (
            <OptionGroup
              question={q}
              multi={false}
              onToggle={(value) => handlers.onAnswerQuestion?.(step.id, q.id, value)}
            />
          ) : q.type === 'multiselect' && q.options ? (
            <OptionGroup
              question={q}
              multi
              onToggle={(value, selected) => {
                const vals = multiselectValues(q.answer)
                const next = selected ? vals.filter((v) => v !== value) : [...vals, value]
                handlers.onAnswerQuestion?.(step.id, q.id, JSON.stringify(next))
              }}
            />
          ) : (
            <input
              type={q.type === 'number' ? 'number' : 'text'}
              className={cn(s.input, q.type === 'number' && s.inputNumber)}
              placeholder={q.placeholder}
              defaultValue={q.answer}
              onChange={(e) => handlers.onAnswerQuestion?.(step.id, q.id, e.target.value)}
            />
          )}
        </Flex>
      ))}
      <button type="button" className={s.submit} onClick={() => handlers.onSubmitForm?.(step.id)}>
        Continue
      </button>
    </Flex>
  )
}
