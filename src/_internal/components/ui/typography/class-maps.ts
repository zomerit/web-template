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

/**
 * role → font-size (+md: step) and weight. RFC 0031 §3.
 *
 * The *body* scale is written compact-first and steps **down** at `md`: a phone is held at
 * arm's length by a thumb, and iOS sets its own body text at 17px for that reason, so the
 * desktop sizes read as fine print on one. The *heading* scale still steps up at `md`, where
 * there is room for it. Every value is rem-based, so Dynamic Type (`--text-scale`) still
 * multiplies through.
 */
export const roleClass: Record<TextRole, string> = {
  display: 'text-4xl md:text-5xl font-bold', // size 8 → 9
  title: 'text-2xl md:text-3xl font-bold', // size 6 → 7
  heading: 'text-xl md:text-2xl font-semibold', // size 5 → 6
  subheading: 'text-lg md:text-xl font-semibold', // size 4 → 5
  body: 'text-[1.0625rem] md:text-base font-normal', // 17px (iOS body) → size 3
  label: 'text-[0.9375rem] md:text-sm font-medium', // 15px → size 2
  caption: 'text-[0.8125rem] md:text-xs font-normal', // 13px → size 1
  footnote: 'text-[0.8125rem] md:text-xs font-normal', // 13px → size 1 — fine print, legal text
}
