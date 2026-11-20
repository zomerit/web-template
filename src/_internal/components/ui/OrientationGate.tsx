import { useEffect, useState } from 'react'
import { isPhoneLandscape, PHONE_LANDSCAPE_QUERY } from '../../lib/portrait-lock'
import { ScreenRotationAlt } from './icons'
import { Icon } from './Icon'
import { Flex } from './layout/Flex'
import { Heading } from './typography/Heading'
import { Text } from './typography/Text'
import { kitMessages } from '@internal/lib'

const s = {
  // Above every other layer the kit can raise (dialogs at z-modal, WarmupIndicator at z-blocking): a
  // phone on its side has nothing worth showing, including an open sheet. `fixed` to the viewport
  // rather than absolute, so it covers whatever the app renders — shell or pre-auth page alike.
  overlay: 'fixed inset-0 z-marker flex items-center justify-center bg-surface px-8 text-center',
  // The glyph is a phone mid-turn; rotating it upright is the instruction itself.
  icon: 'text-subtle-foreground motion-safe:animate-[portrait-nudge_2.4s_ease-in-out_infinite]',
}

/**
 * Covers the app while a phone is held sideways, asking for portrait back (RFC 0011's shell has
 * one compact form, and it is an upright one — see `portrait-lock.ts`).
 *
 * The page stays mounted underneath: rotating back reveals the same screen, with whatever was
 * typed still in it. Mounted once by `bootstrap`, so it also covers routes rendered outside the
 * `Layout` (a landing page, an onboarding gate). Tablets and desktops never see it.
 */
export function OrientationGate() {
  const [sideways, setSideways] = useState(isPhoneLandscape)

  useEffect(() => {
    const mql = window.matchMedia(PHONE_LANDSCAPE_QUERY)
    const onChange = () => setSideways(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  if (!sideways) return null

  return (
    <div className={s.overlay} data-component="OrientationGate" data-part="overlay" role="alert">
      <Flex direction="column" align="center" gap="3">
        <Icon icon={ScreenRotationAlt} size="xl" className={s.icon} aria-hidden />
        <Heading role="heading">{kitMessages().feedback.portraitTitle}</Heading>
        <Text role="body" color="muted" className="max-w-xs">
          {kitMessages().feedback.portraitMessage}
        </Text>
      </Flex>
    </div>
  )
}
