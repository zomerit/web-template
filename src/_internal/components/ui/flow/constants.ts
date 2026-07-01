import type { AppIcon } from '@internal/ui/icons'
import {
  CheckCircle,
  Error,
  Article,
  Bolt,
  ChatBubble,
  EditNote,
  Help,
  Lightbulb,
  ManageSearch,
  RocketLaunch,
  TaskAlt,
  Terminal,
} from '@internal/ui/icons'
import type { FlowStep, StepKind, StepStatus, ToolStepType } from './types'

/** Icon shown in the badge at the top of each step box, by content kind. */
export const KIND_ICON: Record<StepKind, AppIcon> = {
  form: Help,
  markdown: Article,
  task: TaskAlt,
}

export const KIND_LABEL: Record<StepKind, string> = {
  form: 'Questions',
  markdown: 'Note',
  task: 'Task',
}

/** The big glyph rendered inside the box body, signalling the *type* of work. */
const TOOL_TYPE_ICON: Record<ToolStepType, AppIcon> = {
  read: ManageSearch,
  edit: EditNote,
  preview: RocketLaunch,
  run: Terminal,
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

/** Tailwind classes for the kind/status icon badge at the top of the box. */
export const STATUS_BADGE: Record<StepStatus, string> = {
  anticipated: 'bg-muted text-muted-foreground',
  planned: 'bg-muted text-muted-foreground',
  active: 'bg-primary text-primary-foreground',
  blocked: 'bg-warning-subtle text-warning-subtle-foreground',
  complete: 'bg-success-subtle text-success-subtle-foreground',
  skipped: 'bg-muted text-muted-foreground',
  failed: 'bg-destructive-subtle text-destructive-subtle-foreground',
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

/** The small status icon in the badge at the top of the box. */
export function stepIcon(kind: StepKind, status: StepStatus): AppIcon {
  if (status === 'complete') return CheckCircle
  if (status === 'failed') return Error
  if (status === 'active') return Bolt
  return KIND_ICON[kind]
}

/** The big type glyph inside the box — what the step *is* (read, edit, prompt, …). */
export function stepGlyph(step: FlowStep): AppIcon {
  if (step.kind === 'form') return Help
  if (step.kind === 'markdown') {
    return step.role === 'prompt' ? ChatBubble : Lightbulb
  }
  return step.toolType ? TOOL_TYPE_ICON[step.toolType] : TaskAlt
}
