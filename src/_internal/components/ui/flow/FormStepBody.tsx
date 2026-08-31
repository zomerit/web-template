import { useState } from 'react'
import { Check } from '@internal/ui/icons'
import { cn } from '../../../lib'
import { Icon } from '../Icon'
import { Flex } from '../layout/Flex'
import { Text } from '../typography/Text'
import { type FlowQuestion, type FlowStep } from './types'

/** Callbacks a `form` step needs from the consuming app. */
export type FormStepHandlers = {
  onAnswerQuestion?: (stepId: string, questionId: string, answer: string) => void
  onSubmitForm?: (stepId: string, actionId?: string) => void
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
  submitSecondary:
    'self-start rounded-lg border border-border bg-surface text-foreground text-[13px] font-medium px-3.5 py-2 hover:bg-muted transition-colors cursor-pointer',
  answerLabel: 'font-medium uppercase tracking-[0.5px] text-subtle-foreground',
  answerValue: 'font-semibold text-foreground',
}

const OTHER_LABEL = 'Other'
const OTHER_PLACEHOLDER = 'Type your own answer…'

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

/**
 * Choice input for `select` / `multiselect`. Works on the decoded value list and
 * hands the next list back to the caller, which encodes it into the step answer.
 *
 * Every option set also offers an **Other** escape hatch (as in Claude Code): the
 * agent's options are rarely exhaustive, so the user can always type their own
 * answer instead of being forced into the closest wrong one. A free-typed answer
 * is just a value outside `options` — it round-trips as plain text.
 */
function OptionGroup({
  question: q,
  multi,
  onChange,
}: {
  question: FlowQuestion
  multi: boolean
  onChange: (values: string[]) => void
}) {
  const options = q.options ?? []
  const values = multi ? multiselectValues(q.answer) : q.answer ? [q.answer] : []
  const known = new Set(options.map((o) => o.value))
  const otherValue = values.find((v) => !known.has(v)) ?? ''
  const [otherOpen, setOtherOpen] = useState(Boolean(otherValue))
  const compact = isCompactOptions(options)

  const pickOption = (value: string, selected: boolean) => {
    if (multi) {
      onChange(selected ? values.filter((v) => v !== value) : [...values, value])
      return
    }
    // Single choice: picking a listed option replaces any free-typed answer.
    setOtherOpen(false)
    onChange([value])
  }

  const toggleOther = () => {
    if (otherOpen) {
      setOtherOpen(false)
      onChange(values.filter((v) => known.has(v)))
      return
    }
    setOtherOpen(true)
    // Single choice: switching to Other deselects the listed option.
    if (!multi) onChange([])
  }

  const changeOther = (text: string) => {
    const listed = multi ? values.filter((v) => known.has(v)) : []
    onChange(text ? [...listed, text] : listed)
  }

  return (
    <>
      <div className={compact ? s.optionsRow : s.optionsCol} role={multi ? 'group' : 'radiogroup'} aria-label={q.label}>
        {options.map((o) => {
          const selected = values.includes(o.value)
          return (
            <button
              key={o.value}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={selected}
              className={compact ? s.pill(selected) : s.option(selected)}
              onClick={() => pickOption(o.value, selected)}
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
        <button
          type="button"
          role={multi ? 'checkbox' : 'radio'}
          aria-checked={otherOpen}
          className={compact ? s.pill(otherOpen) : s.option(otherOpen)}
          onClick={toggleOther}
        >
          {compact ? (
            otherOpen && <Icon icon={Check} size="xs" />
          ) : (
            <span className={s.indicator(otherOpen, multi)} aria-hidden>
              {otherOpen && <Icon icon={Check} size="xs" />}
            </span>
          )}
          {OTHER_LABEL}
        </button>
      </div>
      {otherOpen && (
        <input
          type="text"
          autoFocus
          className={s.input}
          placeholder={q.placeholder ?? OTHER_PLACEHOLDER}
          defaultValue={otherValue}
          aria-label={`${q.label} — ${OTHER_LABEL}`}
          onChange={(e) => changeOther(e.target.value)}
        />
      )}
    </>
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
              onChange={(values) => handlers.onAnswerQuestion?.(step.id, q.id, values[0] ?? '')}
            />
          ) : q.type === 'multiselect' && q.options ? (
            <OptionGroup
              question={q}
              multi
              onChange={(values) => handlers.onAnswerQuestion?.(step.id, q.id, JSON.stringify(values))}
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
      <Flex gap="2" wrap="wrap">
        <button type="button" className={s.submit} onClick={() => handlers.onSubmitForm?.(step.id)}>
          Continue
        </button>
        {step.actions?.map((a) => (
          <button
            key={a.id}
            type="button"
            className={s.submitSecondary}
            onClick={() => handlers.onSubmitForm?.(step.id, a.id)}
          >
            {a.label}
          </button>
        ))}
      </Flex>
    </Flex>
  )
}
