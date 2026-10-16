export type CalendarView = 'month' | 'week' | 'day' | 'agenda'

export type CalendarEvent = {
  id: string
  start: Date
  end: Date
  title: string
  allDay?: boolean
  /** A chart colour slot, 1–6, for events of one kind (a staff member, a leave type). */
  color?: 1 | 2 | 3 | 4 | 5 | 6
}

/** Hours shaded as working time in week and day views, e.g. `{ start: '09:00', end: '17:00', days: [1,2,3,4,5] }`. */
export type WorkingHours = { start: string; end: string; days?: number[] }

export type CalendarRange = { start: Date; end: Date }
