/* eslint-disable kit/no-physical-side -- physical on purpose: the card docks by viewport corners measured in dock.ts (RFC 0151 §4.1) */
import { useEffect, useId, useRef } from 'react'
import { cn, kitMessages } from '@internal/lib'
import { Button } from '../ui/Button'
import { Callout } from '../ui/Callout'
import { IconButton } from '../ui/IconButton'
import { VolumeOff, VolumeUp } from '@internal/ui/icons'
import { Flex } from '../ui/layout/Flex'
import { Heading } from '../ui/typography/Heading'
import { Text } from '../ui/typography/Text'
import type { TourDock } from './dock'
import type { Tour, TourStep, TourVariant } from './tour-types'

// RFC 0126 §5 — the card: centred for the intro and the close, docked away from the target during
// a step, a sheet across the width on a phone. It is the tour's dialog.

export type TourCardMode = 'intro' | 'step' | 'outro' | 'other-version' | 'desktop-only'

export interface TourCardProps {
  mode: TourCardMode
  tour: Tour
  step?: TourStep
  index: number
  count: number
  dock: TourDock
  variant: TourVariant
  /** Development builds only: the anchor a skipped step was looking for. */
  skippedAnchor?: string
  /** The step is still moving (finding, gliding, clicking): `aria-busy` until it's done. */
  busy?: boolean
  /** The closing card's "where to replay" line. */
  replayHint?: string
  soundMuted: boolean
  onSound(muted: boolean): void
  onStart(): void
  onDecline(): void
  onNext(): void
  onBack(): void
  onSkip(): void
  onClose(): void
  onOtherVersion(): void
}

const s = {
  card: {
    base: 'pointer-events-auto fixed z-tour-card flex flex-col gap-3 border border-border bg-surface p-5 text-foreground shadow-modal outline-none',
    desktop:
      'w-[min(380px,calc(100vw-32px))] rounded-xl motion-safe:transition-[top,left,right,bottom,transform] motion-safe:duration-slow',
    mobile:
      'inset-x-2 rounded-2xl pb-[calc(1.25rem+env(safe-area-inset-bottom))] motion-safe:transition-[top,bottom] motion-safe:duration-slow',
  },
  dock: {
    center: 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2',
    'top-left': 'left-4 top-4',
    'top-right': 'right-4 top-4',
    'bottom-left': 'bottom-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    top: 'top-[calc(0.5rem+env(safe-area-inset-top))]',
    bottom: 'bottom-2',
  } satisfies Record<TourDock, string>,
  mobileCenter: 'bottom-2',
  header: 'items-start justify-between gap-3',
  count: 'tabular-nums',
  dots: 'flex gap-1.5',
  dot: (on: boolean) => cn('h-1.5 w-1.5 rounded-full', on ? 'bg-primary' : 'bg-border'),
  actions: 'flex-wrap items-center justify-end gap-2',
  srOnly: 'sr-only',
}

function Dots({ index, count }: { index: number; count: number }) {
  return (
    <span aria-hidden="true" data-part="dots" className={s.dots}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={s.dot(i === index)} />
      ))}
    </span>
  )
}

export function TourCard(props: TourCardProps) {
  const { mode, tour, step, index, count, dock, variant, skippedAnchor, replayHint, soundMuted, busy = false } = props
  const titleId = useId()
  const bodyId = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  // The primary button takes focus whenever the card changes what it asks.
  useEffect(() => {
    rootRef.current?.querySelector<HTMLButtonElement>('[data-tour-primary]')?.focus({ preventScroll: true })
  }, [mode, index])

  const isLast = index >= count - 1
  let title = tour.title
  let body: string | undefined = tour.description
  if (mode === 'step' && step) {
    title = step.title
    body = step.body
  } else if (mode === 'outro') {
    title = 'That’s it'
    body = replayHint
  } else if (mode === 'other-version') {
    title = 'The screen changed size'
    body = 'This tour has a different version for this size.'
  } else if (mode === 'desktop-only') {
    body = 'This tour is best seen on a computer.'
  }

  const position =
    variant === 'mobile'
      ? dock === 'top'
        ? s.dock.top
        : s.mobileCenter
      : s.dock[dock === 'top' || dock === 'bottom' ? 'center' : dock]

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-busy={busy}
      aria-labelledby={titleId}
      aria-describedby={body ? bodyId : undefined}
      data-component="TourCard"
      data-part="dock"
      data-dock={dock}
      className={cn(s.card.base, variant === 'mobile' ? s.card.mobile : s.card.desktop, position)}
    >
      <Flex className={s.header}>
        <Flex direction="column" gap="1">
          {mode === 'step' && (
            <Flex align="center" gap="2">
              <Text role="caption" color="muted" className={s.count}>
                {kitMessages().tour.stepCount(index + 1, count)}
              </Text>
              <Dots index={index} count={count} />
            </Flex>
          )}
          <Heading as="h2" role="title" id={titleId}>
            {title}
          </Heading>
        </Flex>
        <IconButton
          icon={soundMuted ? VolumeOff : VolumeUp}
          aria-label={kitMessages().tour.sound}
          aria-pressed={!soundMuted}
          size="sm"
          variant="ghost"
          onClick={() => props.onSound(!soundMuted)}
        />
      </Flex>

      {body && (
        <Text as="p" role="body" color="muted" id={bodyId}>
          {body}
        </Text>
      )}

      {mode === 'step' && skippedAnchor && (
        <Callout type="warning" title={kitMessages().tour.stepSkipped} size="1">
          {kitMessages().tour.targetNotFound(skippedAnchor)}
        </Callout>
      )}

      {/* Announces each step: the dialog itself only names itself once. */}
      <span aria-live="polite" className={s.srOnly}>
        {mode === 'step' && step
          ? kitMessages().tour.stepAnnouncement(index + 1, count, step.title, step.body ?? '')
          : ''}
      </span>

      <Flex data-part="actions" className={s.actions}>
        {mode === 'intro' && (
          <>
            <Button variant="ghost" size="md" onClick={props.onDecline}>
              {kitMessages().tour.notNow}
            </Button>
            <Button data-tour-primary="" size="md" onClick={props.onStart}>
              {kitMessages().tour.start}
            </Button>
          </>
        )}
        {mode === 'step' && (
          <>
            <Button variant="ghost" size="md" onClick={props.onSkip}>
              {kitMessages().tour.skipTour}
            </Button>
            {index > 0 && (
              <Button variant="outline" size="md" onClick={props.onBack}>
                {kitMessages().common.back}
              </Button>
            )}
            <Button data-tour-primary="" size="md" onClick={props.onNext}>
              {isLast ? kitMessages().common.done : kitMessages().common.next}
            </Button>
          </>
        )}
        {mode === 'other-version' && (
          <>
            <Button variant="ghost" size="md" onClick={props.onClose}>
              {kitMessages().common.close}
            </Button>
            <Button data-tour-primary="" size="md" onClick={props.onOtherVersion}>
              {kitMessages().tour.startAgain}
            </Button>
          </>
        )}
        {(mode === 'outro' || mode === 'desktop-only') && (
          <Button data-tour-primary="" size="md" onClick={props.onClose}>
            {kitMessages().common.close}
          </Button>
        )}
      </Flex>
    </div>
  )
}
