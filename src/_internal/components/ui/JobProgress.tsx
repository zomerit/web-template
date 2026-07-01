import { cn } from '@internal/lib'
import { Flex } from './layout/Flex'
import { Progress } from './Progress'
import { Spinner } from './Spinner'
import { Text } from './typography/Text'

export type JobStepState = 'pending' | 'running' | 'done' | 'error' | 'cancelled'

export type JobProgressStep = {
  label: string
  state: JobStepState
  detail?: string | null
}

export type JobProgressStatus = 'pending' | 'running' | 'done' | 'error' | 'needs-attention' | 'cancelled'

type Props = {
  steps: JobProgressStep[]
  progress?: number
  status?: JobProgressStatus
  className?: string
}

const STEP_DOT: Record<JobStepState, string> = {
  pending: 'bg-muted-foreground/30',
  running: 'bg-primary',
  done: 'bg-success',
  error: 'bg-destructive',
  cancelled: 'bg-muted-foreground/30',
}

const STEP_LABEL: Record<JobStepState, string> = {
  pending: 'text-muted-foreground',
  running: 'text-foreground',
  done: 'text-foreground',
  error: 'text-destructive',
  cancelled: 'text-muted-foreground',
}

const s = {
  root: 'w-full',
  step: 'flex items-start gap-2 py-0.5',
  dot: 'mt-1 shrink-0 size-1.5 rounded-full',
  stepInfo: 'flex flex-col gap-0 min-w-0',
}

export function JobProgress({ steps, progress, status, className }: Props) {
  const isRunning = status === 'running' || status === 'pending'
  const doneCount = steps.filter((s) => s.state === 'done').length
  const derivedProgress = progress ?? (steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0)

  return (
    <Flex direction="column" gap="3" className={cn(s.root, className)}>
      <Flex direction="column" gap="1">
        {steps.map((step, i) => (
          <div key={i} className={s.step}>
            {step.state === 'running' ? (
              <Spinner size="sm" className="mt-0.5 shrink-0 text-primary" />
            ) : (
              <span className={cn(s.dot, STEP_DOT[step.state])} />
            )}
            <div className={s.stepInfo}>
              <Text role="label" className={STEP_LABEL[step.state]}>
                {step.label}
              </Text>
              {step.detail && (
                <Text role="caption" className="text-muted-foreground truncate">
                  {step.detail}
                </Text>
              )}
            </div>
          </div>
        ))}
      </Flex>
      <Progress
        value={isRunning && derivedProgress === 0 ? undefined : derivedProgress}
        color={
          status === 'done' ? 'success' : status === 'error' || status === 'needs-attention' ? 'destructive' : 'primary'
        }
        size="sm"
      />
    </Flex>
  )
}
