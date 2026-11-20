import type { ReactNode } from 'react'

/**
 * The canonical field vocabulary for schema-driven surfaces.
 *
 * A `Field<T>` is to `Form` / `ObjectViewer` what `Column<Row>` (0015) is to
 * `DataTable`: a single declarative description of one field that drives its
 * editor, its read-only display, its validation, and its layout. The same
 * array powers an editable `Form`, a read-only `ObjectViewer`, and (via the
 * wizard's `WizardField`) the multi-step `Wizard`.
 */
export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'color'
  | 'select'
  | 'multi-select'
  | 'custom'
  // RFC 0151 §4.4 — each maps to a primitive the kit has.
  /** `Switch`; the value is a boolean. */
  | 'boolean'
  /** `RadioGroup` over `options`; the value is the chosen option's value. */
  | 'radio'
  /** `TimePicker`; the value is `'HH:mm'`. */
  | 'time'
  /** `InputText` with the right keyboard and autofill, and a built-in format check. */
  | 'email'
  | 'tel'
  | 'url'
  | 'password'
  /** Upload through `uploadFile` with `upload`; the value is a `FileFieldValue` (or an array with `upload.multiple`). */
  | 'file'
  /** `RichTextEditor` with uploads off; the value is Markdown. */
  | 'rich-text'
  /** `InputNumber` in `currency` (ISO 4217), shown and formatted by `Intl`. */
  | 'currency'
  /** A repeating group of `fields` (invoice lines, phone numbers): rows from `md`, cards below. The value is an array. */
  | 'list'

/** What a `file` field holds once its upload finished. */
export type FileFieldValue = { id: string; name: string; size: number; contentType: string }

/** For a `file` field: the app's upload endpoints and limits, as `uploadFile` takes them. */
export type FieldUpload = {
  createUpload: (args: {
    filename: string
    contentType: string
    sizeBytes: number
  }) => Promise<{ fileId: string; uploadUrl: string; headers?: Record<string, string> }>
  completeUpload: (fileId: string) => Promise<unknown>
  maxSizeMb?: number
  /** Comma-separated matcher, as the File service takes it: `image/*,application/pdf`. */
  allowedContentTypes?: string
  /** Several files; the value is then `FileFieldValue[]`. */
  multiple?: boolean
}

export type FieldOption = {
  label: string
  value: string
  /** Disable selection of this single option (still rendered, greyed out). */
  disabled?: boolean
}

/** Context handed to a `type: 'custom'` field's `input` renderer. */
export type FieldInputContext<T> = {
  value: unknown
  onChange: (value: unknown) => void
  /** The full working draft — for fields whose editor depends on siblings. */
  draft: T
  invalid: boolean
  disabled: boolean
  /** Put on the editor's focusable control so the field's `<label htmlFor>` names it (WCAG 1.3.1). */
  id: string
  /** Id of the field's error / comment, if shown — put on the same control (WCAG 3.3.1). */
  'aria-describedby'?: string
}

export type FieldSize = 'sm' | 'md' | 'lg'

/**
 * How a schema's `section` groups are presented:
 * - `'divided'` — one surface, groups separated by a rule (the default; use
 *   when the form already sits inside a card).
 * - `'card'` — each group is its own card, the footer below them all. The
 *   settings-page shape: give the form no card of its own.
 */
export type SectionVariant = 'divided' | 'card'

export type Field<T> = {
  /** Stable identity + accessor key into T. */
  key: keyof T & string
  /** Field label. */
  label: string
  /** Drives the editor + default formatter. Default 'text'. */
  type?: FieldType

  /**
   * Group heading this field belongs to. Consecutive fields sharing a
   * `section` render together under that heading; fields with no `section`
   * render ungrouped. A schema where no field sets one renders exactly as
   * before — a single unlabelled grid.
   */
  section?: string

  /** Markdown helper text, rendered under the field (and label tooltip). */
  comment?: string
  /** Placeholder for the editor while empty. */
  placeholder?: string
  /** Mark required — adds the asterisk and a built-in empty check. */
  required?: boolean

  /** Options for 'select' / 'multi-select' / 'radio'. */
  options?: FieldOption[]

  /** ISO 4217 code for `currency`, e.g. 'EUR'. Default 'EUR'. */
  currency?: string
  /** For `file`: the upload calls and limits `uploadFile` takes. */
  upload?: FieldUpload

  // ── list (type: 'list') ──
  /** The fields of one row. Each is validated per row; a nested `list` is not supported. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a row's own type is the feature's
  fields?: Field<any>[]
  /** The add button's label. Default "Add". */
  addLabel?: string
  /** A new row's values. Default: each row field empty. */
  newRow?: () => Record<string, unknown>

  /** Initial visible rows for 'textarea'. Default 4. */
  rows?: number

  /** Disable the editor. A predicate receives the working draft. */
  disabled?: boolean | ((draft: T) => boolean)
  /** Hide the field entirely. A predicate receives the working draft. */
  hidden?: boolean | ((draft: T) => boolean)
  /** Render the value but never allow editing (always read-only). */
  readOnly?: boolean

  /** Grid columns the field spans. Default 1. */
  span?: 1 | 2

  // ── number (type: 'number' / 'currency'); for 'list', the fewest and most rows ──
  min?: number
  max?: number
  step?: number
  float?: boolean
  precision?: number

  /**
   * Per-field validation. Return an error message to mark invalid, or
   * null/undefined when valid. Runs on blur and on submit. The `required`
   * empty check runs first and short-circuits this.
   */
  validate?: (value: T[keyof T], draft: T) => string | null | undefined

  /**
   * A check that asks the server ("is this number already used?"). Runs after the synchronous
   * checks pass, on blur and on submit; the field shows it is checking meanwhile. A result for a
   * value the field no longer holds is dropped, and `signal` aborts when a newer check starts.
   */
  validateAsync?: (value: T[keyof T], draft: T, signal: AbortSignal) => Promise<string | null | undefined>

  /**
   * Display formatter for read-only render (ObjectViewer + Form readOnly).
   * Defaults to a type-aware formatter of `value`.
   */
  format?: (value: T[keyof T], draft: T) => ReactNode

  /** Editor override — required when `type: 'custom'`. */
  input?: (ctx: FieldInputContext<T>) => ReactNode
}

export type FormProps<T> = {
  fields: Field<T>[]
  /**
   * Seed values. The form keeps an internal working draft seeded from this;
   * it re-seeds whenever the `value` reference changes (e.g. after an async
   * load or a successful save), so a parent store stays the source of truth.
   */
  value: T
  /** Called on submit with the validated draft. Receives the full T. */
  onSubmit?: (value: T) => void | Promise<void>
  /** Called on every field edit with the current draft (optional mirror). */
  onChange?: (value: T) => void

  /** Cross-field validation — return an error message or null/undefined. */
  validate?: (value: T) => string | null | undefined

  /** Grid columns. Default 1. */
  columns?: 1 | 2
  size?: FieldSize
  /** Presentation for `section` groups. Default 'divided'. */
  sectionVariant?: SectionVariant

  /** Submit button label. Default 'Save changes'. */
  submitLabel?: string
  /** Drives the submit button's disabled + busy state (store-controlled). */
  submitting?: boolean
  /** Form-level error (e.g. from the server) shown above the footer. */
  error?: string | null
  /** Transient success note shown next to the submit button. */
  savedMessage?: string | null
  /** Extra controls rendered in the footer, left of the submit button. */
  footer?: ReactNode
  /** Hide the built-in footer entirely (caller drives submission). */
  hideFooter?: boolean

  /** Render every field read-only with no footer (same as ObjectViewer). */
  readOnly?: boolean

  className?: string
}

export type ObjectViewerProps<T> = {
  fields: Field<T>[]
  value: T
  columns?: 1 | 2
  size?: FieldSize
  /** Presentation for `section` groups. Default 'divided'. */
  sectionVariant?: SectionVariant
  className?: string
}
