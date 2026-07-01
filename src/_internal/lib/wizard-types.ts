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
  onComplete?: (allData: Record<string, Record<string, unknown>>) => void
}

export type WizardMode = WizardServerMode | WizardClientMode
