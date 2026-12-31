import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { apiTourProgress, useLayoutClass, whenBootLoaderGone, type TourProgressStore } from '@internal/lib'
import { useNotification } from '../layout/notifications/use-notification'
import { chooseDock } from './dock'
import { isBehindModal, queryAnchor, revealElement, waitForAnchor } from './find-anchor'
import { createClickSound } from './click-sound'
import { prefersReducedMotion, type Point } from './glide'
import { hasVersionFor, pickAutomaticTour } from './pick-tour'
import { simulateClick } from './simulate-click'
import { TourCard, type TourCardMode } from './TourCard'
import { TourPointer, type TourPointerHandle } from './TourPointer'
import { registerHost, type StartTourOptions } from './tour-registry'
import { createTourRunner, type TourEnv, type TourRunner, type TourRunState, type TourSpeed } from './tour-runner'
import { TourSpotlight } from './TourSpotlight'
import type { Tour, TourProgress, TourStatus, TourVariant } from './tour-types'

// RFC 0126 — mounts Quick help: starts tours (a `?tour=` link, `startTour`, a first run, an offer),
// wires the pure runner to the router and the DOM, and draws the card, pointer and spotlight in a
// layer of its own that shields the page while a tour runs (§7.6).

export interface TourHostProps {
  tours: Tour[]
  /** When this person started using the app. Gates first-run (on/after `since`) and offers (before `from`). */
  userSince?: string | Date | null
  /** While true, nothing starts by itself. Links and buttons still work. */
  paused?: boolean
  /** A `?tour=` id that isn't in `tours`. */
  onUnknownTour?: (id: string) => void
  /** The closing card's "where to replay" line. */
  replayHint?: string
  /** Where progress is kept. Default: the platform's tours plugin. */
  progress?: TourProgressStore
}

const LAYER_ID = 'tour-layer'
const AUTO_KEY = 'tour:auto'
const AUTO_SHOWN_KEY = 'tour:auto-shown'
const SPEED_KEY = 'tour:speed'
/** How long the screen must be still before something starts by itself. */
const IDLE_MS = 1500
/** A route change this soon after the tour acted is the tour's own. */
const OWN_ROUTE_MS = 1500
const CARD_SIZE = { width: 380, height: 220 }
const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'

const s = {
  layer: 'fixed inset-0 z-tour',
}

function session(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function setSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // Storage blocked: the setting lasts until reload.
  }
}

function centreOf(el: Element): Point {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function abortableWait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true }
    )
  })
}

/** Open menus and popovers (Radix poppers) — not the tour's own card. */
const OPEN_LAYER = '[data-radix-popper-content-wrapper] > [data-state="open"]'
/** The phone's menu drawer. */
const OPEN_DRAWER = '[data-component="NavDrawer"][data-state="open"]'

/** Set while the tour closes a menu itself, so its own Escape handling lets the key through. */
let dismissing = false

function pressEscape(layer: Element) {
  dismissing = true
  try {
    layer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  } finally {
    dismissing = false
  }
}

/**
 * A menu the tour opened hides the rest of the page from assistive tech (`aria-hidden`) and from
 * the pointer, so a step whose target is outside it must close it first — as a person would.
 *
 * So does the phone's menu drawer, which is open when a tour is started from the account menu in it.
 * That one closes only for a target that is on the page behind it: one that is nowhere yet may still
 * be loading in the drawer itself.
 */
function dismissLayersHiding(anchor: string) {
  if (queryAnchor(anchor)) return
  document.querySelectorAll(OPEN_LAYER).forEach(pressEscape)
  const drawer = document.querySelector(OPEN_DRAWER)
  if (drawer && isBehindModal(anchor)) pressEscape(drawer)
}

type Run = {
  tour: Tour
  variant: TourVariant
  state: TourRunState | null
  /** A card with no runner behind it. */
  mode?: Extract<TourCardMode, 'desktop-only' | 'other-version'>
}

/** The layer every tour draws into, outside the app's root. Its native listeners stop pointer and
 *  focus events from reaching `document`, where an open kit menu would read them as "outside" and close. */
function useLayer(): HTMLElement | null {
  const [layer] = useState(() => {
    if (typeof document === 'undefined') return null
    const el = document.createElement('div')
    el.id = LAYER_ID
    return el
  })
  useEffect(() => {
    if (!layer) return
    const stop = (event: Event) => event.stopPropagation()
    const types = ['pointerdown', 'mousedown', 'click', 'focusin', 'touchstart'] as const
    types.forEach((type) => layer.addEventListener(type, stop))
    document.body.appendChild(layer)
    // A modal the tour opened (the phone's menu drawer, a menu) hides every other body child from
    // assistive tech — the tour's card included. The card is the one thing that must stay heard.
    // The modal library marks what it hid with `data-aria-hidden`; the pointer's own `aria-hidden`
    // (it's decoration) carries no such mark and stays.
    const keepHeard = new MutationObserver((records) => {
      for (const { target } of records) {
        if (target instanceof Element && target.hasAttribute('data-aria-hidden')) target.removeAttribute('aria-hidden')
      }
    })
    keepHeard.observe(layer, { attributes: true, attributeFilter: ['aria-hidden'], subtree: true })
    return () => {
      keepHeard.disconnect()
      types.forEach((type) => layer.removeEventListener(type, stop))
      layer.remove()
    }
  }, [layer])
  return layer
}

export function TourHost({ tours, userSince, paused = false, onUnknownTour, replayHint, progress }: TourHostProps) {
  const layer = useLayer()
  const navigate = useNavigate()
  const location = useLocation()
  const { widthClass, pointer } = useLayoutClass()
  const variantNow: TourVariant = widthClass === 'compact' ? 'mobile' : 'desktop'

  const [store] = useState<TourProgressStore>(() => progress ?? apiTourProgress())
  const [sound] = useState(createClickSound)
  const [soundMuted, setSoundMuted] = useState(sound.muted)
  const [records, setRecords] = useState<TourProgress[] | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  const [offer, setOffer] = useState<Tour | null>(null)

  const runnerRef = useRef<TourRunner | null>(null)
  const runRef = useRef<Run | null>(null)
  const pointerRef = useRef<TourPointerHandle>(null)
  const routeRef = useRef('')
  const lastTourAction = useRef(0)
  const lastRouteChange = useRef(0)
  const focusBefore = useRef<Element | null>(null)
  /** A `once` start asked for before progress loaded. */
  const onceWaiting = useRef<string | null>(null)

  const route = location.pathname + location.search

  function update(next: Run | null) {
    runRef.current = next
    setRun(next)
  }

  function markOwnAction() {
    lastTourAction.current = Date.now()
  }

  function save(tour: Tour, variant: TourVariant, status: TourStatus, step: string | null) {
    const entry = { tourId: tour.id, version: tour.version ?? 1, status, step, variant }
    store.save(entry)
    setRecords((rows) => [
      ...(rows ?? []).filter((r) => r.tourId !== tour.id),
      { ...entry, updatedAt: new Date().toISOString() },
    ])
  }

  function cardCentre(): Point {
    const card = layer?.querySelector('[data-component="TourCard"]')
    return card ? centreOf(card) : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  }

  function makeEnv(tour: Tour, variant: TourVariant): TourEnv {
    const speed: TourSpeed = session(SPEED_KEY) === 'instant' ? 'instant' : 'normal'
    // A hidden tab runs no animation frames: animate only while someone can see it.
    const still = () => speed === 'instant' || document.hidden
    return {
      speed,
      navigate(to) {
        markOwnAction()
        if (to.startsWith('?')) navigate({ search: to })
        else navigate(to)
      },
      currentRoute: () => routeRef.current,
      prepare: (anchor) => dismissLayersHiding(anchor),
      find: (anchor, opts) => waitForAnchor(anchor, opts),
      reveal: (el, signal) => revealElement(el, { instant: still() || prefersReducedMotion(), signal }),
      click(el) {
        markOwnAction()
        return simulateClick(el)
      },
      async glide(el, signal) {
        const handle = pointerRef.current
        if (!handle) return
        const point = el ? centreOf(el) : cardCentre()
        handle.show()
        if (still()) return handle.placeAt(point)
        await handle.glideTo(point, signal)
        // The target can still move while the pointer travels (a late scroll, a layout shift): land on it.
        const now = el ? centreOf(el) : point
        if (!signal.aborted && Math.hypot(now.x - point.x, now.y - point.y) > 2) handle.placeAt(now)
      },
      async press(signal) {
        if (still()) return
        sound.play()
        await pointerRef.current?.press(signal)
      },
      wait: (ms, signal) => (speed === 'instant' ? Promise.resolve() : abortableWait(ms, signal)),
      onProgress: (status, step) => save(tour, variant, status, step),
    }
  }

  function begin(tour: Tour) {
    if (runRef.current) return // never two at once
    setOffer(null)
    focusBefore.current = document.activeElement
    const variant = variantNow
    if (variant === 'mobile' && tour.mobile === false) {
      update({ tour, variant, state: null, mode: 'desktop-only' })
      return
    }
    const runner = createTourRunner(tour, variant, makeEnv(tour, variant), (state) => {
      if (runRef.current?.tour !== tour) return
      if (state.phase === 'ended') close()
      else update({ ...runRef.current, state })
    })
    runnerRef.current = runner
    update({ tour, variant, state: runner.getState() })
  }

  function close() {
    runnerRef.current?.dispose()
    runnerRef.current = null
    pointerRef.current?.hide()
    update(null)
    const back = focusBefore.current
    focusBefore.current = null
    if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true })
  }

  const startById = useEffectEvent((id: string) => {
    const tour = tours.find((t) => t.id === id)
    if (tour) begin(tour)
    else onUnknownTour?.(id)
  })
  const startKnown = useEffectEvent((id: string, opts?: StartTourOptions) => {
    const tour = tours.find((t) => t.id === id)
    if (!tour) return
    if (!opts?.once) return begin(tour)
    if (!records) {
      onceWaiting.current = id
      return
    }
    // Not recorded when refused here: the feature asks again the next time it is used.
    if (session(AUTO_KEY) === 'off' || runRef.current || document.querySelector(OPEN_DIALOG)) return
    if (!hasVersionFor(tour, variantNow)) return
    const seen = records.find((r) => r.tourId === tour.id)
    if (seen && seen.version >= (tour.version ?? 1)) return
    begin(tour)
  })
  const reportUnknown = useEffectEvent((id: string) => onUnknownTour?.(id))

  // Register for `useTours()` (a Get help list) and `startTour()` calls.
  const hostKey = useId()
  useEffect(
    () =>
      registerHost(hostKey, {
        tours,
        progress: records ?? [],
        start: (id, opts) => startKnown(id, opts),
        unknown: (id) => reportUnknown(id),
      }),
    [hostKey, tours, records]
  )

  useEffect(() => {
    let live = true
    store.load().then(
      (rows) => live && setRecords(rows),
      () => live && setRecords([])
    )
    return () => {
      live = false
    }
  }, [store])

  useEffect(() => {
    const id = onceWaiting.current
    if (!records || !id) return
    onceWaiting.current = null
    startKnown(id, { once: true })
  }, [records])

  // A route change the tour didn't make ends it (browser Back, a link in a toast). The first route is
  // not a change, and neither is the same one again (StrictMode repeats the effect): a tour that was
  // asked for before this host mounted is already open by then.
  const onRoute = useEffectEvent((next: string) => {
    const previous = routeRef.current
    routeRef.current = next
    lastRouteChange.current = Date.now()
    if (!previous || previous === next) return
    if (runnerRef.current && Date.now() - lastTourAction.current > OWN_ROUTE_MS) runnerRef.current.interrupt()
  })
  useEffect(() => onRoute(route), [route])

  // `?tour=<id>`, `?tour=none`, `?tour-speed=instant` (RFC 0126 §10.2).
  const onSearch = useEffectEvent((search: string) => {
    const params = new URLSearchParams(search)
    const id = params.get('tour')
    const speed = params.get('tour-speed')
    if (id === null && speed === null) return
    params.delete('tour')
    params.delete('tour-speed')
    if (speed) setSession(SPEED_KEY, speed)
    markOwnAction()
    const rest = params.toString()
    navigate({ pathname: location.pathname, search: rest ? `?${rest}` : '', hash: location.hash }, { replace: true })
    if (id === 'none') setSession(AUTO_KEY, 'off')
    else if (id) startById(id)
  })
  useEffect(() => {
    // After the commit, not inside it: starting a tour sets state.
    queueMicrotask(() => onSearch(location.search))
  }, [location.search])

  // Automatic starts: at most one per session, on a finished, idle screen (RFC 0126 §10.1, §10.4).
  const tryAutomatic = useEffectEvent((): boolean => {
    if (!records || paused || runRef.current) return false
    if (session(AUTO_KEY) === 'off' || session(AUTO_SHOWN_KEY)) return true
    if (document.querySelector(OPEN_DIALOG)) return false
    if (Date.now() - lastRouteChange.current < IDLE_MS) return false
    const pick = pickAutomaticTour(tours, records, { userSince, now: Date.now(), variant: variantNow })
    setSession(AUTO_SHOWN_KEY, '1')
    if (pick?.kind === 'first-run') begin(pick.tour)
    else if (pick?.kind === 'offer') setOffer(pick.tour)
    return true
  })
  const recordsLoaded = records !== null
  useEffect(() => {
    if (!recordsLoaded) return
    let timer: ReturnType<typeof setInterval> | undefined
    let live = true
    void whenBootLoaderGone().then(() => {
      if (!live || tryAutomatic()) return
      timer = setInterval(() => {
        if (tryAutomatic()) clearInterval(timer)
      }, 500)
    })
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [recordsLoaded])

  // The offer lives in the shell's notification area, on every page (RFC 0125).
  useNotification(
    offer && {
      id: `tour-offer:${offer.id}`,
      type: 'info',
      title: `New: ${offer.title}`,
      message: offer.description ?? 'See where it is.',
      closable: true,
      actions: [{ label: 'Show me', handler: () => begin(offer) }],
      onClose: () => {
        save(offer, variantNow, 'declined', null)
        setOffer(null)
      },
    }
  )

  // The screen changed size class: this version's steps no longer fit (RFC 0126 §9).
  const onWidth = useEffectEvent((variant: TourVariant) => {
    const current = runRef.current
    if (!current?.state || current.variant === variant || current.mode) return
    if (current.state.phase === 'intro' || current.state.phase === 'ended') return
    runnerRef.current?.dispose()
    runnerRef.current = null
    pointerRef.current?.hide()
    update({ ...current, state: null, mode: 'other-version' })
  })
  useEffect(() => onWidth(variantNow), [variantNow])

  // While a tour runs it owns the keyboard: taken in the capture phase, so an open menu never sees it.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (dismissing) return
    const runner = runnerRef.current
    const current = runRef.current
    if (!current) return
    const card = layer?.querySelector<HTMLElement>('[data-component="TourCard"]')
    const inCard = !!card && card.contains(event.target as Node)
    const phase = current.state?.phase
    let handled = true
    if (event.key === 'Escape') {
      if (!runner) close()
      else if (phase === 'intro') runner.decline()
      else if (phase === 'outro') runner.finish()
      else runner.skip()
    } else if (event.key === 'ArrowRight' && runner && phase !== 'intro') {
      if (phase === 'outro') runner.finish()
      else runner.next()
    } else if (event.key === 'ArrowLeft' && runner) {
      runner.back()
    } else if (event.key === 'Enter' && !inCard && runner) {
      if (phase === 'intro') runner.start()
      else if (phase === 'outro') runner.finish()
      else runner.next()
    } else if (event.key === 'Tab' && card) {
      const focusable = Array.from(card.querySelectorAll<HTMLElement>('button:not([disabled])'))
      if (focusable.length === 0) return
      const at = focusable.indexOf(document.activeElement as HTMLElement)
      const nextIndex = at === -1 ? 0 : (at + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length
      focusable[nextIndex].focus()
    } else {
      handled = false
    }
    if (handled) {
      event.preventDefault()
      event.stopPropagation()
    }
  })
  const active = run !== null
  useEffect(() => {
    if (!active) return
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener, { capture: true })
    return () => window.removeEventListener('keydown', listener, { capture: true })
  }, [active])

  if (!layer || !run) return null

  // The skip notice is for authors and tests: development builds, or a run at test speed, so a test
  // against a production build sees a broken step too.
  const showSkips = !import.meta.env.PROD || session(SPEED_KEY) === 'instant'

  const runner = runnerRef.current
  const state = run.state
  const phase = state?.phase
  const step = state && phase !== 'intro' && phase !== 'outro' ? state.steps[state.index] : undefined
  const mode: TourCardMode = run.mode ?? (phase === 'intro' ? 'intro' : phase === 'outro' ? 'outro' : 'step')
  const target = mode === 'step' ? (state?.target ?? null) : null
  const dock =
    mode === 'step'
      ? chooseDock(
          target?.getBoundingClientRect() ?? null,
          { width: window.innerWidth, height: window.innerHeight },
          CARD_SIZE,
          run.variant
        )
      : 'center'

  return createPortal(
    <div data-component="TourHost" data-part="layer" className={s.layer} style={{ pointerEvents: 'auto' }}>
      <TourSpotlight target={target} />
      <TourPointer ref={pointerRef} kind={pointer === 'coarse' ? 'finger' : 'cursor'} />
      <TourCard
        mode={mode}
        tour={run.tour}
        step={step}
        index={state?.index ?? 0}
        count={state?.steps.length ?? 0}
        dock={dock}
        variant={run.variant}
        skippedAnchor={showSkips && state?.skipped && !step?.optional ? step?.target : undefined}
        busy={mode === 'step' && phase !== 'ready'}
        replayHint={replayHint}
        soundMuted={soundMuted}
        onSound={(muted) => {
          sound.setMuted(muted)
          setSoundMuted(muted)
          if (!muted) sound.unlock()
        }}
        onStart={() => {
          sound.unlock()
          pointerRef.current?.placeAt(cardCentre())
          runner?.start()
        }}
        onDecline={() => runner?.decline()}
        onNext={() => runner?.next()}
        onBack={() => runner?.back()}
        onSkip={() => runner?.skip()}
        onClose={() => (runner && phase === 'outro' ? runner.finish() : close())}
        onOtherVersion={() => {
          const { tour } = run
          close()
          begin(tour)
        }}
      />
    </div>,
    layer
  )
}
