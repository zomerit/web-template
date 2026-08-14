import type { StepKind, StepStatus } from './types'

export const KIND_LABEL: Record<StepKind, string> = {
  form: 'Questions',
  markdown: 'Note',
  task: 'Task',
  brief: 'Brief',
}

/** Tailwind classes for the step-box outer border/ring, keyed by status. */
export const STATUS_RING: Record<StepStatus, string> = {
  anticipated: 'border-dashed border-border opacity-70',
  planned: 'border-dashed border-border opacity-90',
  active: 'border-primary ring-2 ring-primary/30',
  blocked: 'border-warning-border ring-2 ring-warning/30',
  complete: 'border-border',
  skipped: 'border-border opacity-50',
  failed: 'border-destructive-border ring-2 ring-destructive/20',
}

/** Future steps blend into the canvas; settled/active steps sit on a raised surface. */
export function stepSurface(status: StepStatus): string {
  return status === 'anticipated' || status === 'planned' ? 'bg-muted' : 'bg-surface'
}

export const STATUS_LABEL: Record<StepStatus, string> = {
  anticipated: 'Anticipated',
  planned: 'Planned',
  active: 'Working',
  blocked: 'Needs input',
  complete: 'Done',
  skipped: 'Skipped',
  failed: 'Failed',
}
