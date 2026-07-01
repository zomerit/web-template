import type { WizardStep } from '@internal/lib'

export type StepFormState = {
  values: Record<string, string>
  fileValues: Record<string, File[]>
}

export function emptyStepState(step: WizardStep): StepFormState {
  return {
    values: Object.fromEntries(step.fields.map((f) => [f.id, ''])),
    fileValues: Object.fromEntries(step.fields.filter((f) => f.type === 'file').map((f) => [f.id, []])),
  }
}

export function isStepValid(step: WizardStep, state: StepFormState): boolean {
  return step.fields.every((field) => {
    if (!field.required) return true
    if (field.type === 'file') return state.fileValues[field.id]?.length > 0
    return state.values[field.id]?.trim() !== ''
  })
}

export function collectStepData(step: WizardStep, state: StepFormState): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  for (const field of step.fields) {
    if (field.type === 'file') {
      data[field.id] = filesMeta(state.fileValues[field.id] ?? [])
    } else {
      data[field.id] = state.values[field.id] ?? ''
    }
  }
  return data
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function filesMeta(files: File[]) {
  return files.map((f) => ({ name: f.name, size: f.size, type: f.type }))
}
