import { Edit } from '@internal/ui/icons'
import { cn } from '../../../lib'
import { AttachmentChips } from '../AttachmentChips'
import { Icon } from '../Icon'
import { Box } from '../layout/Box'
import { Flex } from '../layout/Flex'
import { Markdown } from '../Markdown'
import { Text } from '../typography/Text'
import { FormStepBody, type FormStepHandlers } from './FormStepBody'
import { STATUS_RING, stepSurface } from './constants'
import { type FlowStep, type FlowStepBase, type StepBodyRenderer, type StepContent, type StepRenderers } from './types'

/** Callbacks the consuming app wires up for the kit's own step kinds. */
export type StepCardHandlers = FormStepHandlers & {
  onEditStep?: (stepId: string) => void
  /** Handle internal link clicks in the step body (e.g. navigate to /code?path=…). */
  onLinkClick?: (href: string) => void
}

const s = {
  root: (status: FlowStep['status'], tintClass?: string, removing?: boolean, wide?: boolean) =>
    cn(
      'group relative w-full rounded-2xl border px-5 py-4 shadow-sm transition-colors flow-step-pop',
      // A box the user only reads is easiest to read narrow. A box the user has to *answer* is
      // a form, and a form crammed into a reading column stacks into a very tall card — so a
      // blocked step takes the stream's full width for as long as it is waiting.
      wide ? 'max-w-[720px]' : 'max-w-[480px]',
      status === 'active' && 'overflow-hidden',
      tintClass ?? stepSurface(status),
      STATUS_RING[status],
      // Being undone — the box stays readable but reads as "on its way out"
      // until the server confirms and it disappears.
      removing && 'border-dashed border-destructive-border opacity-60 shadow-none'
    ),
  working: 'absolute bottom-0 inset-x-0 h-[3px]',
  title: 'text-foreground truncate',
  editBtn:
    'opacity-0 group-hover:opacity-100 flex items-center justify-center shrink-0 w-7 h-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer',
  markdown: 'text-sm text-foreground leading-relaxed [&>ul]:pl-0',
  body: 'text-sm text-foreground leading-relaxed',
}

/** The registry, erased — indexing a mapped type by a runtime string needs one loose read. */
type LooseRenderers = Record<string, StepBodyRenderer<FlowStepBase & StepContent> | undefined>

/**
 * The step as one of the kit's own kinds, or null when it belongs to the app.
 * `FlowStep<Extra>` can't be narrowed by discriminant while `Extra` is an open
 * type parameter, so the builtin path is separated once, here.
 */
function builtinStep(step: FlowStepBase & StepContent): FlowStep | null {
  return step.kind === 'form' || step.kind === 'markdown' ? (step as FlowStep) : null
}

/** Body for the kinds the kit renders itself: a markdown note or an input form. */
function BuiltinStepBody({
  step,
  handlers,
  onBodyClick,
}: {
  step: FlowStep
  handlers: StepCardHandlers
  onBodyClick?: (e: React.MouseEvent<HTMLDivElement>) => void
}) {
  if (step.kind === 'markdown') {
    return (
      <>
        {step.content && (
          <Box mt="3" onClick={onBodyClick}>
            <Markdown content={step.content} className={s.markdown} animate={step.streaming} />
          </Box>
        )}
        {/* What was attached to this note — the same chips the composer showed. */}
        {step.attachments && step.attachments.length > 0 && (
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
      </>
    )
  }

  return (
    <>
      {step.body && (
        <Box mt="3" className={s.body} onClick={onBodyClick}>
          <Markdown content={step.body} />
        </Box>
      )}
      <FormStepBody step={step} handlers={handlers} />
    </>
  )
}

export function StepCard<Extra extends StepContent = never>({
  step,
  handlers,
  renderers,
  tints,
  removing = false,
}: {
  step: FlowStep<Extra>
  handlers: StepCardHandlers
  /** Body renderers for the app's own step kinds (RFC 0024 §6 — the open registry). */
  renderers?: StepRenderers<Extra>
  /** `tint` name → Tailwind surface classes; app-owned, since the names are. */
  tints?: Record<string, string>
  /** This step is being undone — render it as pending removal (dashed outline). */
  removing?: boolean
}) {
  const canEdit = step.status === 'complete' && !!handlers.onEditStep
  const builtin = builtinStep(step)
  // …except a bare confirmation gate (a blocked form with no questions), which is one button
  // and would read as an empty expanse.
  const wide = step.status === 'blocked' && !(builtin?.kind === 'form' && builtin.questions.length === 0)
  const renderCustom = builtin ? undefined : (renderers as LooseRenderers | undefined)?.[step.kind]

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
    <div className={s.root(step.status, step.tint ? tints?.[step.tint] : undefined, removing, wide)}>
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

      {builtin && <BuiltinStepBody step={builtin} handlers={handlers} onBodyClick={handleBodyClick} />}

      {/* An app-owned kind draws its own content region inside this chrome. */}
      {renderCustom && <>{renderCustom(step)}</>}

      {step.status === 'active' && (
        <span className={s.working} aria-hidden>
          <span className="flow-working-comet" />
          <span className="flow-working-comet flow-working-comet-echo" />
        </span>
      )}
    </div>
  )
}
