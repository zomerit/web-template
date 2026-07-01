import { cn } from '../../../lib'
import { Box } from '../layout/Box'
import { Flex } from '../layout/Flex'
import { Icon } from '../Icon'
import { Markdown } from '../Markdown'
import { Select } from '../select/Select'
import { Spinner } from '../Spinner'
import { Text } from '../typography/Text'
import { STATUS_BADGE, STATUS_RING, stepGlyph, stepIcon, stepSurface } from './constants'
import { type FlowQuestion, type FlowStep } from './types'
import { Edit } from '@internal/ui/icons'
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
}

const s = {
  root: (status: FlowStep['status'], tint?: string) =>
    cn(
      'group relative w-full max-w-[480px] rounded-2xl border px-5 pt-7 pb-4 shadow-sm transition-colors',
      tint ? (TINT_SURFACE[tint] ?? stepSurface(status)) : stepSurface(status),
      STATUS_RING[status]
    ),
  badge: (status: FlowStep['status']) =>
    cn(
      'absolute -top-4 left-5 flex items-center justify-center w-8 h-8 rounded-full border-4 border-muted shadow-sm',
      STATUS_BADGE[status]
    ),
  glyph: 'flex items-center justify-center w-10 h-10 rounded-xl bg-muted text-muted-foreground shrink-0',
  title: 'font-semibold text-foreground truncate',
  editBtn:
    'opacity-0 group-hover:opacity-100 flex items-center justify-center shrink-0 w-7 h-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer',
  markdown: 'text-sm text-foreground leading-relaxed',
  task: {
    track: 'h-1.5 w-full rounded-full bg-muted overflow-hidden',
    bar: 'h-full rounded-full bg-primary transition-[width] duration-500',
    body: 'text-sm text-foreground leading-relaxed [&_ul]:list-[circle] [&_ul]:pl-5 [&_ul]:space-y-1',
  },
  form: {
    qLabel: 'font-medium text-foreground',
    input:
      'w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-foreground placeholder:text-subtle-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/30',
    inputNumber: 'max-w-[100px]',
    select: 'w-full',
    submit:
      'self-start rounded-lg bg-primary text-primary-foreground text-[13px] font-medium px-3.5 py-2 hover:opacity-90 transition-opacity cursor-pointer',
    answerLabel: 'font-medium uppercase tracking-[0.5px] text-subtle-foreground',
    answerValue: 'font-semibold text-foreground',
  },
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

  if (!editable || step.questions.length === 0) return null

  return (
    <Flex direction="column" gap="3" mt="3">
      {step.questions.map((q) => (
        <Flex key={q.id} direction="column" gap="2">
          <Text role="label" className={s.form.qLabel}>
            {q.label}
          </Text>
          {q.type === 'select' && q.options ? (
            <Select
              className={s.form.select}
              items={q.options}
              placeholder={q.placeholder}
              defaultValue={q.answer}
              onValueChange={(v) => handlers.onAnswerQuestion(step.id, q.id, v ?? '')}
            />
          ) : q.type === 'multiselect' && q.options ? (
            <Select
              multiple
              className={s.form.select}
              items={q.options}
              placeholder={q.placeholder}
              defaultValue={q.answer ? (JSON.parse(q.answer) as string[]) : []}
              onValueChange={(v) => handlers.onAnswerQuestion(step.id, q.id, JSON.stringify(v))}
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
      <span className={s.badge(step.status)}>
        {step.status === 'active' ? (
          <Spinner size="sm" className="text-primary-foreground" />
        ) : (
          <Icon icon={stepIcon(step.kind, step.status)} size="sm" />
        )}
      </span>

      <Flex align="center" gap="3">
        {/* Big in-box glyph signalling the *type* of step (read, edit, prompt, …). */}
        <span className={s.glyph}>
          <Icon icon={stepGlyph(step)} size="md" />
        </span>
        <Box grow className="min-w-0">
          <Text role="body" as="div" className={s.title}>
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
        <Box mt="3" className={s.task.body} onClick={handleBodyClick}>
          <Markdown content={step.body} />
        </Box>
      )}

      {step.kind === 'task' && typeof step.progress === 'number' && (
        <Box mt="3" className={s.task.track}>
          <div className={s.task.bar} style={{ width: `${step.progress}%` }} />
        </Box>
      )}

      {step.kind === 'form' && <FormBody step={step} handlers={handlers} />}
    </div>
  )
}
