import type { ComponentPropsWithoutRef, ElementType, ReactNode, Ref } from 'react'

/** The shared 0–9 spacing scale (RFC 0020 §3). Closed — no off-scale values. */
export type Space = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

/** The named radius scale from `primitives.css` (RFC 0010/0020 §3). */
export type Radius = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'

/** A scale value, or a breakpoint object for responsive layouts (RFC 0020 §4). */
export type Responsive<T> = T | { initial?: T; sm?: T; md?: T; lg?: T; xl?: T }

type SpaceProps = {
  p?: Responsive<Space>
  px?: Responsive<Space>
  py?: Responsive<Space>
  pt?: Responsive<Space>
  pr?: Responsive<Space>
  pb?: Responsive<Space>
  pl?: Responsive<Space>
  /** Padding at the start side: the left in a left-to-right language, the right in Arabic or Hebrew. */
  ps?: Responsive<Space>
  /** Padding at the end side. */
  pe?: Responsive<Space>
  m?: Responsive<Space>
  mx?: Responsive<Space>
  my?: Responsive<Space>
  mt?: Responsive<Space>
  mr?: Responsive<Space>
  mb?: Responsive<Space>
  ml?: Responsive<Space>
  /** Margin at the start side. */
  ms?: Responsive<Space>
  /** Margin at the end side. */
  me?: Responsive<Space>
}

export type BoxProps = Omit<ComponentPropsWithoutRef<'div'>, 'className'> &
  SpaceProps & {
    as?: 'div' | 'span' | 'section' | 'article' | 'main' | 'aside' | 'header' | 'footer'
    display?: Responsive<'none' | 'inline' | 'inline-block' | 'block'>
    width?: Responsive<'auto' | 'full' | 'fit'>
    height?: Responsive<'auto' | 'full' | 'fit'>
    radius?: Radius
    /** SwiftUI `Spacer`-style: take the remaining space along the parent's main axis. */
    grow?: Responsive<boolean>
    /** Disable flex shrink (renders as `shrink-0`) when explicitly `false` is passed. */
    shrink?: Responsive<boolean>
    children?: ReactNode
    className?: string
    /** React 19 ref-as-prop — forwarded to the rendered element (e.g. portal slots). */
    ref?: Ref<HTMLDivElement>
  }

export type FlexProps = BoxProps & {
  direction?: Responsive<'row' | 'column' | 'row-reverse' | 'column-reverse'>
  align?: Responsive<'start' | 'center' | 'end' | 'baseline' | 'stretch'>
  justify?: Responsive<'start' | 'center' | 'end' | 'between'>
  wrap?: Responsive<'nowrap' | 'wrap' | 'wrap-reverse'>
  gap?: Responsive<Space>
  gapX?: Responsive<Space>
  gapY?: Responsive<Space>
}

export type GridProps = BoxProps & {
  columns?: Responsive<'1' | '2' | '3' | '4' | '5' | '6' | 'auto'>
  rows?: Responsive<'1' | '2' | '3' | '4'>
  flow?: Responsive<'row' | 'column' | 'dense'>
  align?: Responsive<'start' | 'center' | 'end' | 'stretch'>
  justify?: Responsive<'start' | 'center' | 'end' | 'between'>
  gap?: Responsive<Space>
  gapX?: Responsive<Space>
  gapY?: Responsive<Space>
}

export type SectionProps = BoxProps & {
  /** Vertical padding step — default `'3'`. */
  size?: '1' | '2' | '3' | '4'
}

export type ContainerProps = BoxProps & {
  /** Max-width step — default `'3'`. */
  size?: '1' | '2' | '3' | '4'
  /** Default `'center'` (`mx-auto`). */
  align?: 'left' | 'center'
}

export type PolymorphicAs = ElementType
