import { useEffect, useRef, useState } from 'react'
import { cn } from '@internal/lib'
import type { WizardMode, WizardStep, WizardProgress, WizardStepResponse } from '@internal/lib'
import { s } from './wizard-styles'
import { emptyStepState, isStepValid, collectStepData } from './wizard-utils'
import type { StepFormState } from './wizard-utils'
import { StepSidebar } from './StepSidebar'
import { FieldRenderer } from './FieldRenderer'
import { Button } from '../Button'

// ─── Types ────────────────────────────────────────────────────────────────────

export type WizardProps = {
  mode: WizardMode
  onCancel?: () => void
  className?: string
}

type WizardState =
  | { phase: 'loading' }
  | {
      phase: 'step'
      step: WizardStep
      progress: WizardProgress
      history: Array<{ step: WizardStep; data: Record<string, unknown> }>
    }
  | { phase: 'done' }
  | { phase: 'error'; message: string }

// ─── Component ────────────────────────────────────────────────────────────────

export function Wizard({ mode, onCancel, className }: WizardProps) {
  const clientSteps = mode.type === 'client' ? mode.steps : []
  const clientAllData = useRef<Record<string, Record<string, unknown>>>({})

  // For client mode the initial step is known synchronously from props, so it's derived
  // directly as the initial state (no effect needed). Server mode starts in 'loading' and
  // is resolved by the fetch effect below.
  const [wizState, setWizState] = useState<WizardState>(() => {
    if (mode.type === 'server') return { phase: 'loading' }
    const step = clientSteps[0]
    if (!step) return { phase: 'done' }
    return { phase: 'step', step, progress: { current: 1, total: clientSteps.length }, history: [] }
  })
  const [formState, setFormState] = useState<StepFormState>(() => {
    const step = mode.type === 'client' ? clientSteps[0] : undefined
    return step ? emptyStepState(step) : { values: {}, fileValues: {} }
  })
  const [submitting, setSubmitting] = useState(false)

  const [clientIndex, setClientIndex] = useState(0)

  // Step names for the sidebar. Server mode holds them in state and updates them as the
  // server sends new ones; client mode reads them straight off `steps` every render, because
  // a client wizard can add steps as earlier answers come in (freezing them at mount left
  // the sidebar showing "Step 3", "Step 4", … for every step derived later).
  const [serverNames, setServerNames] = useState<string[]>(mode.type === 'server' ? (mode.stepNames ?? []) : [])
  const sidebarNames = mode.type === 'client' ? mode.steps.map((step) => step.title) : serverNames
  const setSidebarNames = setServerNames

  // ── Init (server mode only — client mode is derived above) ─────────────────

  useEffect(() => {
    if (mode.type !== 'server') return
    mode
      .onFetchStep()
      .then((resp) => {
        if (resp.stepNames) setSidebarNames(resp.stepNames)
        if (!resp.step) {
          setWizState({ phase: 'done' })
        } else {
          setWizState({ phase: 'step', step: resp.step, progress: resp.progress, history: [] })
          setFormState(emptyStepState(resp.step))
        }
      })
      .catch((err) => setWizState({ phase: 'error', message: String(err) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Handlers ──────────────────────────────────────────────────────────────

  /**
   * Client mode renders the step straight from props: the caller can rebuild `steps` as
   * answers come in (an uploaded file, a chosen outcome), and a copy frozen in state at
   * navigation time would show none of it. Server mode keeps the state copy — it is the
   * only place that step lives.
   */
  const activeStepOf = (state: WizardState): WizardStep | null => {
    if (state.phase !== 'step') return null
    return mode.type === 'client' ? (clientSteps[clientIndex] ?? state.step) : state.step
  }

  const handleNext = async () => {
    if (wizState.phase !== 'step') return
    const { history } = wizState
    const step = activeStepOf(wizState)!
    const stepData = collectStepData(step, formState)

    setSubmitting(true)
    try {
      if (mode.type === 'server') {
        const resp: WizardStepResponse = await mode.onSubmitStep(step.id, stepData)
        if (resp.stepNames) setSidebarNames(resp.stepNames)
        if (!resp.step) {
          setWizState({ phase: 'done' })
          mode.onComplete?.()
        } else {
          setWizState({
            phase: 'step',
            step: resp.step,
            progress: resp.progress,
            history: [...history, { step, data: stepData }],
          })
          setFormState(emptyStepState(resp.step))
        }
      } else {
        clientAllData.current[step.id] = stepData
        const nextIndex = clientIndex + 1
        const nextStep = clientSteps[nextIndex]
        if (!nextStep) {
          setWizState({ phase: 'done' })
          mode.onComplete?.(clientAllData.current)
        } else {
          setClientIndex(nextIndex)
          setWizState({
            phase: 'step',
            step: nextStep,
            progress: { current: nextIndex + 1, total: clientSteps.length },
            history: [...history, { step, data: stepData }],
          })
          setFormState(emptyStepState(nextStep))
        }
      }
    } catch (err) {
      setWizState({ phase: 'error', message: String(err) })
    } finally {
      setSubmitting(false)
    }
  }

  const handleBack = () => {
    if (wizState.phase !== 'step') return
    const { history } = wizState
    if (history.length === 0) return

    const prev = history[history.length - 1]
    const newHistory = history.slice(0, -1)

    if (mode.type === 'client') setClientIndex(clientIndex - 1)

    const prevIndex = mode.type === 'client' ? clientIndex - 1 : history.length - 1
    setWizState({
      phase: 'step',
      step: prev.step,
      progress: {
        current: prevIndex + 1,
        total: mode.type === 'client' ? clientSteps.length : wizState.progress.total,
      },
      history: newHistory,
    })
    setFormState(emptyStepState(prev.step))
  }

  // ── Loading / error / done ────────────────────────────────────────────────

  if (wizState.phase === 'loading') {
    return (
      <div className={cn('flex items-center justify-center h-full', className)}>
        <p className="text-sm text-zinc-400 dark:text-zinc-500">Loading…</p>
      </div>
    )
  }

  if (wizState.phase === 'error') {
    return (
      <div className={cn('flex items-center justify-center h-full px-8', className)}>
        <p className="text-sm text-red-500">{wizState.message}</p>
      </div>
    )
  }

  if (wizState.phase === 'done') {
    return (
      <div className={cn(s.done.root, className)}>
        <div className={s.done.icon}>✓</div>
        <h2 className={s.done.title}>Setup complete</h2>
        <p className={s.done.desc}>Your project is ready. Loading workspace…</p>
      </div>
    )
  }

  // ── Active step ───────────────────────────────────────────────────────────

  const { history } = wizState
  const step = activeStepOf(wizState)!
  // Client mode's step count can grow as answers come in, so progress is derived from props
  // too — a total frozen at mount would trim the sidebar and mislabel the final step.
  const progress = mode.type === 'client' ? { current: clientIndex + 1, total: clientSteps.length } : wizState.progress
  // A custom-body step is not a form, so it owns its own validity (`canAdvance`); a field
  // step validates itself. `body` only ever reaches here in client mode.
  const valid = step.body ? step.canAdvance !== false : isStepValid(step, formState)
  const isFirst = history.length === 0
  const isLast = progress.current === progress.total
  const finishLabel = (mode.type === 'client' && mode.finishLabel) || 'Complete setup'

  // Pad/trim to match actual total in case names haven't updated yet
  const resolvedSidebarNames =
    sidebarNames.length === progress.total
      ? sidebarNames
      : Array.from({ length: progress.total }, (_, i) => sidebarNames[i] ?? `Step ${i + 1}`)

  return (
    <div className={cn(s.root, className)}>
      {/* Left sidebar */}
      <StepSidebar stepNames={resolvedSidebarNames} progress={progress} />

      {/* Right scrollable content */}
      <div className={s.content.root}>
        <div className={s.content.body}>
          <div className={s.content.header.root}>
            <h2 className={s.content.header.title}>{step.title}</h2>
            {step.description && <p className={s.content.header.desc}>{step.description}</p>}
          </div>

          {step.body ? (
            <div className={s.fields}>{step.body}</div>
          ) : (
            <div className={s.fields}>
              {step.fields.map((field) => (
                <div key={field.id} className={s.field.root}>
                  <label className={s.field.label}>
                    {field.label}
                    {field.required && <span className={s.field.required}>*</span>}
                  </label>
                  <FieldRenderer
                    field={field}
                    value={formState.values[field.id] ?? ''}
                    files={formState.fileValues[field.id] ?? []}
                    onChange={(val) =>
                      setFormState((prev) => ({
                        ...prev,
                        values: { ...prev.values, [field.id]: val },
                      }))
                    }
                    onFilesChange={(files) =>
                      setFormState((prev) => ({
                        ...prev,
                        fileValues: { ...prev.fileValues, [field.id]: files },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {/* Navigation */}
          <div className={s.nav.root}>
            {!isFirst && (
              <Button unstyled type="button" className={s.nav.back} onClick={handleBack} disabled={submitting}>
                Back
              </Button>
            )}
            {onCancel && (
              <Button unstyled type="button" className={s.nav.cancel} onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button unstyled type="button" className={s.nav.next} onClick={handleNext} disabled={!valid || submitting}>
              {submitting ? 'Saving…' : isLast ? finishLabel : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
