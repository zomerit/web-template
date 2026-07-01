import type { TextAlign, TextColor, TextRole, TextWeight } from './types'

export const weightClass: Record<TextWeight, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
}

export const colorClass: Record<TextColor, string> = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  subtle: 'text-subtle-foreground',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
}

export const alignClass: Record<TextAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

/** role → font-size (+md: step) and weight. RFC 0031 §3. */
export const roleClass: Record<TextRole, string> = {
  display: 'text-4xl md:text-5xl font-bold', // size 8 → 9
  title: 'text-2xl md:text-3xl font-bold', // size 6 → 7
  heading: 'text-xl md:text-2xl font-semibold', // size 5 → 6
  subheading: 'text-lg md:text-xl font-semibold', // size 4 → 5
  body: 'text-base font-normal', // size 3 (constant)
  label: 'text-sm font-medium', // size 2 (constant)
  caption: 'text-xs font-normal', // size 1 (constant)
  footnote: 'text-xs font-normal', // size 1 (constant) — fine print, references, legal text
}
