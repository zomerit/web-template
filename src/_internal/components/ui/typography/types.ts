import type { ComponentPropsWithoutRef } from 'react'

export type TextWeight = 'normal' | 'medium' | 'semibold' | 'bold'

/** Semantic-token-only color union — no raw palette, no hex (RFC 0021 §3.2). */
export type TextColor = 'default' | 'muted' | 'subtle' | 'primary' | 'success' | 'warning' | 'destructive'

export type TextAlign = 'left' | 'center' | 'right'

/** Semantic text styles (SwiftUI text-style analogue), RFC 0031 §3. */
export type TextRole = 'display' | 'title' | 'heading' | 'subheading' | 'body' | 'label' | 'caption' | 'footnote'

export type TextProps = Omit<ComponentPropsWithoutRef<'span'>, 'color'> & {
  weight?: TextWeight
  color?: TextColor
  align?: TextAlign
  role?: TextRole
  /** Single-line ellipsis truncation. */
  truncate?: boolean
  as?: 'span' | 'p' | 'div' | 'label'
}

export type HeadingProps = Omit<ComponentPropsWithoutRef<'h2'>, 'color'> & {
  weight?: TextWeight
  color?: TextColor
  align?: TextAlign
  role?: TextRole
  truncate?: boolean
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
}
