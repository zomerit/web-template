/**
 * Flow — the generic step-stream model (RFC 0024), a ui-kit primitive.
 *
 * A Flow is one run of a multi-step process; a FlowStep is a single step within
 * it. Steps are a discriminated union on `kind` (the content) and always carry a
 * `status` (the certainty / progress). The `<Flow>` primitive renders the stream
 * top-down. The data is produced by the consuming app (e.g. a feature store).
 *
 * The kit ships the two universal kinds — `form` (a step awaiting typed input)
 * and `markdown` (a note). Everything domain-specific is an **app-owned kind**:
 * the model is generic over an extra content union and `<Flow>` takes a renderer
 * per custom kind (RFC 0024 §6 — closed engine, open registry). Nothing about a
 * particular consumer (agents, wizards, briefs) belongs in this file.
 */

import type { ReactNode } from 'react'
import type { MessageAttachment } from '../../../types'

export type StepStatus =
  | 'anticipated' // predicted; may not materialise — ghost / dotted
  | 'planned' // committed; shape may be loose — dotted
  | 'active' // current focus — centred; spinner if working
  | 'blocked' // suspended, awaiting typed input
  | 'complete'
  | 'skipped' // branch not taken
  | 'failed'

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

export type FlowStepBase = {
  id: string
  parentId?: string
  phase?: string
  order: number
  status: StepStatus
  title: string
  /**
   * Name of a card background tint overriding the status surface. The names and
   * their classes are app-owned — pass a `tints` map to `<Flow>` / `<StepCard>`;
   * an unmapped name falls back to the plain status surface.
   */
  tint?: string
}

/** The content kinds the kit renders itself. */
export type BuiltinStepContent =
  | {
      kind: 'form' // wizard input | clarifying question | approval gate
      questions: FlowQuestion[]
      /** Optional markdown note rendered above the questions (e.g. why input is needed). */
      body?: string
      /**
       * Choices offered beside the default submit button, for a gate that can be
       * answered more than one way (e.g. "Continue on Standard" next to
       * "Continue"). Each `id` is handed back to `onSubmitForm` so the app can
       * tell which was pressed; the plain button reports no id.
       */
      actions?: { id: string; label: string }[]
    }
  | {
      kind: 'markdown'
      content: string
      streaming?: boolean
      /**
       * What produced this note — not rendered, but let consumers find turn
       * boundaries in a stream ('prompt' = the input that opened the run).
       */
      role?: 'prompt' | 'reasoning'
      /** Files attached to this note (EDD 0075) — shown as chips/thumbnails under the text. */
      attachments?: MessageAttachment[]
    }

/** The shape any app-owned step content must have: a `kind` discriminator. */
export type StepContent = { kind: string }

export type BuiltinStepKind = BuiltinStepContent['kind']

/** Every kind a flow can hold — the builtin ones plus the app's own. */
export type StepKind<Extra extends StepContent = never> = BuiltinStepKind | Extra['kind']

/**
 * One step in a flow. `Extra` is the consuming app's own content union, e.g.
 * `FlowStep<{ kind: 'task'; progress?: number }>`; omit it for builtin kinds only.
 */
export type FlowStep<Extra extends StepContent = never> = FlowStepBase & (BuiltinStepContent | Extra)

/**
 * Body renderer for one app-owned kind: it draws the card's content region, the
 * kit keeps the card chrome (surface, title, edit affordance, progress bar).
 */
export type StepBodyRenderer<S> = (step: S) => ReactNode

/** The kind → renderer registry a consumer hands to `<Flow>` for its own kinds. */
export type StepRenderers<Extra extends StepContent = never> = {
  [K in Extra['kind']]?: StepBodyRenderer<FlowStepBase & Extract<Extra, { kind: K }>>
}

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

export type Flow<Extra extends StepContent = never> = {
  id: string
  title: string
  status: FlowStatus
  steps: FlowStep<Extra>[]
  events: StepEvent[]
}
