/**
 * Flow — the generic step-stream model (RFC 0024), a ui-kit primitive.
 *
 * A Flow is one run of a multi-step process; a FlowStep is a single step within
 * it. Steps are a discriminated union on `kind` (the content) and always carry a
 * `status` (the certainty / progress). The `<Flow>` primitive renders the stream
 * top-down. The data is produced by the consuming app (e.g. a feature store).
 */

import type { MessageAttachment } from '../../../types'

export type StepStatus =
  | 'anticipated' // predicted; may not materialise — ghost / dotted
  | 'planned' // committed; shape may be loose — dotted
  | 'active' // current focus — centred; spinner if working
  | 'blocked' // suspended, awaiting typed input
  | 'complete'
  | 'skipped' // branch not taken
  | 'failed'

export type StepKind = 'form' | 'markdown' | 'task' | 'brief'

/** The category of work a `task` step represents — drives its big in-box type icon. */
export type ToolStepType = 'read' | 'edit' | 'preview' | 'run'

export type FlowQuestionOption = {
  value: string
  label: string
}

/** A single question rendered as one of the sub-boxes inside a `form` step. */
export type FlowQuestion = {
  id: string
  label: string
  type?: 'text' | 'number' | 'select' | 'multiselect'
  placeholder?: string
  answer?: string
  /** Options for `select` / `multiselect` fields. */
  options?: FlowQuestionOption[]
}

/** RFC 0071 — one option a brief decision can be answered with. */
export type BriefOption = { label: string; consequence: string }

/** RFC 0071 §4 — a single decision inside a proposed/decided brief. */
export type BriefDecision = {
  id: string
  question: string
  options: BriefOption[]
  recommendation: number
  reversibility: 'cheap' | 'costly' | 'one-way'
  answer?: { option: number; by: 'user' | 'default' | 'expert' }
}

/** RFC 0071 §4 — the feature brief a `brief` step carries, presentation-shaped. */
export type FlowBrief = {
  briefId: string
  status: 'proposed' | 'decided' | 'built' | 'superseded'
  title: string
  summary: string
  decisions: BriefDecision[]
}

export type FlowStepBase = {
  id: string
  parentId?: string
  phase?: string
  order: number
  status: StepStatus
  title: string
  /** Optional tint applied to the step card background, overriding the status surface. */
  tint?: 'orange' | 'green'
}

export type FlowStep = FlowStepBase &
  (
    | {
        kind: 'form' // wizard input | agent question | approval gate
        questions: FlowQuestion[]
        /** Optional markdown note rendered above the questions (e.g. why input is needed). */
        body?: string
      }
    | {
        kind: 'markdown'
        content: string
        streaming?: boolean
        role?: 'prompt' | 'reasoning'
        /** Files the user attached to this prompt (EDD 0075) — shown as chips/thumbnails under the text. */
        attachments?: MessageAttachment[]
      }
    | {
        kind: 'task'
        progress?: number
        detail?: string
        /** What kind of work this is — picks the big in-box icon. */
        toolType?: ToolStepType
        /** Aggregated items this step covers, e.g. the file paths read or edited. */
        items?: string[]
        /** Markdown body rendered inside the step card (bullet lists, prose, etc.). */
        body?: string
      }
    | { kind: 'brief'; brief: FlowBrief } // RFC 0071 — a proposed/decided feature brief
  )

export type StepEventType = 'StepCreated' | 'StatusChanged' | 'ResultSubmitted'

/** An immutable transition record — the drill-down / chat-detail surface. */
export type StepEvent = {
  id: string
  stepId: string
  type: StepEventType
  at: string
  message: string
}

export type FlowStatus = 'active' | 'blocked' | 'complete' | 'abandoned' | 'superseded'

export type Flow = {
  id: string
  title: string
  status: FlowStatus
  steps: FlowStep[]
  events: StepEvent[]
}
