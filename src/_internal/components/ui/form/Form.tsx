import { useEffect, useId, useRef, useState } from 'react'
import { haptic, kitMessages } from '@internal/lib'
import { Button } from '../Button'
import { FormField } from './FormField'
import { validateField } from './validate-field'
import { groupFields } from './group-fields'
import type { Field, FormProps } from './types'
import { s } from './form-styles'

function isHidden<T>(field: Field<T>, draft: T): boolean {
  return typeof field.hidden === 'function' ? field.hidden(draft) : Boolean(field.hidden)
}

/**
 * Schema-driven object editor — the form dual of `DataTable` (0015).
 *
 * Owns a working draft seeded from `value`, per-field + cross-field
 * validation, and the submit lifecycle. Each field renders the matching
 * `@internal/ui` primitive for its `type`. Pass `readOnly` (or use
 * `ObjectViewer`) for a non-editable render of the same schema.
 */
export function Form<T extends Record<string, unknown>>({
  fields,
  value,
  onSubmit,
  onChange,
  validate,
  columns = 1,
  size = 'md',
  sectionVariant = 'divided',
  submitLabel,
  submitting = false,
  error,
  savedMessage,
  footer,
  hideFooter = false,
  readOnly = false,
  className,
}: FormProps<T>) {
  // Re-seed the draft whenever the parent passes a new `value` reference
  // (async load, successful save). Stable references never clobber edits.
  const sectionId = useId()
  const [seed, setSeed] = useState(value)
  const [draft, setDraft] = useState(value)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  // Fields with an upload in flight: the form can't be submitted until they finish.
  const [busyFields, setBusyFields] = useState<string[]>([])
  const uploading = busyFields.length > 0
  // `validateAsync` (RFC 0151 §4.4): the fields being checked, the check in flight per field, and
  // the last answer per field with the value it was for, so submit doesn't ask again.
  const [checking, setChecking] = useState<string[]>([])
  const inflight = useRef(new Map<string, AbortController>())
  const answered = useRef(new Map<string, { value: unknown; error: string }>())
  const latest = useRef(draft)
  useEffect(() => {
    latest.current = draft
  })
  useEffect(() => {
    const running = inflight.current
    return () => running.forEach((controller) => controller.abort())
  }, [])

  if (seed !== value) {
    setSeed(value)
    setDraft(value)
    setErrors({})
    setFormError('')
  }

  /** The server's answer for a field's value: '' when fine, `null` when a newer value replaced it. */
  const checkAsync = async (field: Field<T>, current: T): Promise<string | null> => {
    const fieldValue = current[field.key]
    const known = answered.current.get(field.key)
    if (known && Object.is(known.value, fieldValue)) return known.error
    inflight.current.get(field.key)?.abort()
    const controller = new AbortController()
    inflight.current.set(field.key, controller)
    setChecking((keys) => (keys.includes(field.key) ? keys : [...keys, field.key]))
    try {
      const result = (await field.validateAsync!(fieldValue, current, controller.signal)) ?? ''
      if (controller.signal.aborted || !Object.is(latest.current[field.key], fieldValue)) return null
      answered.current.set(field.key, { value: fieldValue, error: result })
      return result
    } catch {
      // A check that could not run (offline, a 500) never blocks the form: the api decides on save.
      return controller.signal.aborted ? null : ''
    } finally {
      if (inflight.current.get(field.key) === controller) {
        inflight.current.delete(field.key)
        setChecking((keys) => keys.filter((key) => key !== field.key))
      }
    }
  }

  const visible = fields.filter((f) => !isHidden(f, draft))

  const setFieldValue = (field: Field<T>, fieldValue: unknown) => {
    const next = { ...draft, [field.key]: fieldValue } as T
    setDraft(next)
    if (errors[field.key]) setErrors((prev) => ({ ...prev, [field.key]: '' }))
    onChange?.(next)
  }

  const blurField = (field: Field<T>) => {
    const msg = validateField(field, draft)
    setErrors((prev) => ({ ...prev, [field.key]: msg }))
    if (msg || !field.validateAsync) return
    void checkAsync(field, draft).then((result) => {
      // A late answer for a value the field no longer holds is dropped.
      if (result !== null) setErrors((prev) => ({ ...prev, [field.key]: result }))
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    for (const field of visible) {
      const msg = validateField(field, draft)
      if (msg) next[field.key] = msg
    }
    // The server checks run after the synchronous ones pass, all at once.
    const pending = visible.filter((field) => field.validateAsync && !next[field.key])
    const answers = await Promise.all(pending.map((field) => checkAsync(field, draft)))
    pending.forEach((field, i) => {
      const answer = answers[i]
      // `null`: the value changed while it was checked — the newer check decides, so wait for it.
      if (answer === null) next[field.key] = next[field.key] ?? ''
      else if (answer) next[field.key] = answer
    })
    const stale = answers.some((answer) => answer === null)
    setErrors(next)
    const cross = validate?.(draft) ?? ''
    setFormError(cross)
    if (Object.keys(next).some((key) => next[key]) || cross || stale) {
      // A no-op outside the iOS app. Only the refusal buzzes: `onSubmit` has no failure signal, so
      // a success haptic would fire on a save that failed.
      haptic('error')
      return
    }
    await onSubmit?.(draft)
  }

  const renderField = (field: Field<T>) => (
    <div key={field.key} className={s.cell(field.span ?? 1, columns)}>
      <FormField
        field={field}
        draft={draft}
        value={draft[field.key]}
        error={errors[field.key] || undefined}
        readOnly={readOnly}
        size={size}
        onChange={(v) => setFieldValue(field, v)}
        onBlur={() => blurField(field)}
        checking={checking.includes(field.key)}
        onBusyChange={(busy) =>
          setBusyFields((keys) => (busy ? [...keys, field.key] : keys.filter((key) => key !== field.key)))
        }
      />
    </div>
  )

  const groups = groupFields(visible)
  const grouped = groups.length > 1 || Boolean(groups[0]?.section)

  const body = grouped ? (
    <div className={s.sections(sectionVariant)}>
      {groups.map((group, i) => {
        const titleId = `${sectionId}-section-${i}`
        return (
          <div
            key={group.section ?? `_${i}`}
            role={group.section ? 'group' : undefined}
            aria-labelledby={group.section ? titleId : undefined}
            className={s.section.wrap(sectionVariant, i === 0)}
          >
            {group.section && (
              <span id={titleId} className={s.section.title(sectionVariant)}>
                {group.section}
              </span>
            )}
            <div className={s.grid(columns)}>{group.fields.map(renderField)}</div>
          </div>
        )
      })}
    </div>
  ) : (
    <div className={s.grid(columns)}>{visible.map(renderField)}</div>
  )

  if (readOnly) return <div className={className ?? s.root}>{body}</div>

  return (
    <form onSubmit={handleSubmit} className={className ?? s.root}>
      {body}

      {!hideFooter && (
        <div className={s.footer.wrap}>
          {footer}
          <Button type="submit" disabled={submitting || uploading}>
            {submitting ? kitMessages().form.saving : (submitLabel ?? kitMessages().form.submit)}
          </Button>
          {(error || formError) && <span className={s.footer.error}>{error || formError}</span>}
          {savedMessage && <span className={s.footer.saved}>{savedMessage}</span>}
        </div>
      )}
    </form>
  )
}
