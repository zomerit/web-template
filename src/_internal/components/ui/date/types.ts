export type DateRange = { from: Date; to: Date | null }
export type WeekValue = { start: Date; end: Date }

export type DatePickerMode = 'single' | 'multiple' | 'week' | 'range'

export type DatePickerSize = 'sm' | 'md' | 'lg'

/** First day of the week, date-fns numbering: 0 = Sunday … 6 = Saturday. */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Per-day flags handed to `dayClassName` and to the day-cell renderer. */
export type DayState = {
  selected: boolean
  inRange: boolean
  today: boolean
  outsideMonth: boolean
  disabled: boolean
}

type DatePickerBaseProps = {
  /** Controlled visible month; defaults to value's month or today. */
  month?: Date
  defaultMonth?: Date
  onMonthChange?: (month: Date) => void

  /** Defaults to the browser locale's first day; see `setDefaultWeekStart`. */
  weekStartsOn?: WeekStart
  min?: Date
  max?: Date
  fromYear?: number
  toYear?: number
  disabled?: (date: Date) => boolean

  size?: DatePickerSize
  className?: string
  /**
   * Extra classes for a single day cell — merged last, so it wins over the
   * built-in day styling (e.g. tinting past selected days differently).
   */
  dayClassName?: (date: Date, state: DayState) => string | undefined
  /** Render the listbox into this container instead of a portal. */
  container?: HTMLElement | null
}

export type SingleDatePickerProps = DatePickerBaseProps & {
  mode?: 'single'
  value?: Date | null
  defaultValue?: Date | null
  onValueChange?: (v: Date | null) => void
}

export type MultipleDatePickerProps = DatePickerBaseProps & {
  mode: 'multiple'
  value?: Date[]
  defaultValue?: Date[]
  onValueChange?: (v: Date[]) => void
}

export type WeekDatePickerProps = DatePickerBaseProps & {
  mode: 'week'
  value?: WeekValue | null
  defaultValue?: WeekValue | null
  onValueChange?: (v: WeekValue | null) => void
}

export type RangeDatePickerProps = DatePickerBaseProps & {
  mode: 'range'
  value?: DateRange | null
  defaultValue?: DateRange | null
  onValueChange?: (v: DateRange | null) => void
}

export type DatePickerProps =
  | SingleDatePickerProps
  | MultipleDatePickerProps
  | WeekDatePickerProps
  | RangeDatePickerProps

export type InputDateProps = {
  value?: Date | null
  defaultValue?: Date | null
  onValueChange?: (v: Date | null) => void

  /** Include a time component (field + popover time sub-field). */
  withTime?: boolean
  /** date-fns format pattern. Defaults: 'yyyy-MM-dd' or 'yyyy-MM-dd HH:mm'. */
  format?: string
  /** Placeholder; defaults to the human form of `format`. */
  placeholder?: string

  min?: Date
  max?: Date
  disabled?: boolean
  /** The field must hold a date, so it gets no clear (×) button. */
  required?: boolean
  size?: DatePickerSize
  radius?: 'none' | 'small' | 'medium' | 'large' | 'full'
  className?: string
  /** Marks the field invalid from outside (a failed Form validation), on top of its own parse check. */
  invalid?: boolean
  /** Wire a `<label htmlFor>` and a hint/error to the field (Form does both — WCAG 1.3.1, 3.3.1). */
  id?: string
  'aria-describedby'?: string

  /** Passed through to the embedded DatePicker. */
  weekStartsOn?: WeekStart
}
