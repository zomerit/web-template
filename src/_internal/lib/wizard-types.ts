import type { ReactNode } from 'react'

export type WizardFieldType = 'text' | 'textarea' | 'number' | 'select' | 'file'

export type WizardSelectOption = {
  value: string
  label: string
}

export type WizardField = {
  id: string
  label: string
  type: WizardFieldType
  required?: boolean
  placeholder?: string
  description?: string
  options?: WizardSelectOption[]
  accept?: string
  multiple?: boolean
}

export type WizardStep = {
  id: string
  title: string
  description?: string
  fields: WizardField[]
  /**
   * Client mode only — a custom step body rendered in place of `fields`, for steps that
   * are not a form (an illustration, prose and a set of outcome buttons). A `ReactNode`
   * cannot cross the wire, so server mode ignores it.
   */
  body?: ReactNode
  /**
   * With `body`, the step owns its own validity and gates **Next** on this. Ignored when
   * the step renders `fields`, which validate themselves.
   */
  canAdvance?: boolean
}

export type WizardProgress = {
  current: number
  total: number
}

export type CompletedWizardStep = {
  step: WizardStep
  data: Record<string, unknown>
}

export type WizardStepResponse = {
  step?: WizardStep | null
  progress: WizardProgress
  /** Server-provided ordered names for all steps in the current path. Updates dynamically (e.g. after DB type is chosen). */
  stepNames?: string[]
  /** Steps before the current one, with their submitted answers — for rebuilding the flow on resume. */
  completedSteps?: CompletedWizardStep[]
}

export type WizardServerMode = {
  type: 'server'
  /** Names of all steps in order — shown in the sidebar nav. Falls back to "Step N" if omitted. */
  stepNames?: string[]
  onFetchStep: () => Promise<WizardStepResponse>
  onSubmitStep: (stepId: string, data: Record<string, unknown>) => Promise<WizardStepResponse>
  onComplete?: () => void
}

export type WizardClientMode = {
  type: 'client'
  steps: WizardStep[]
  /** Label for the final step's advance button. Defaults to 'Complete setup'. */
  finishLabel?: string
  onComplete?: (allData: Record<string, Record<string, unknown>>) => void
}

export type WizardMode = WizardServerMode | WizardClientMode
