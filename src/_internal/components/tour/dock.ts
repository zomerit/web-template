import type { TourVariant } from './tour-types'

// RFC 0126 §5 — where the card sits during a step: never on top of what it points at. Centred
// only with no target (intro, outro, card-only steps).

export type TourDock = 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top' | 'bottom'

type Box = { top: number; left: number; width: number; height: number }
type Size = { width: number; height: number }

const MARGIN = 16
const CLEARANCE = 12

type Corner = Extract<TourDock, 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>
const CORNERS: Corner[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left']

export function cornerBox(corner: Corner, viewport: Size, card: Size): Box {
  const left = corner.endsWith('left') ? MARGIN : viewport.width - MARGIN - card.width
  const top = corner.startsWith('top') ? MARGIN : viewport.height - MARGIN - card.height
  return { top, left, width: card.width, height: card.height }
}

function intersects(a: Box, b: Box): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height
}

export function chooseDock(target: Box | null, viewport: Size, card: Size, variant: TourVariant): TourDock {
  if (!target) return 'center'
  const centre = { x: target.left + target.width / 2, y: target.top + target.height / 2 }
  if (variant === 'mobile') return centre.y > viewport.height / 2 ? 'top' : 'bottom'

  const padded = {
    top: target.top - CLEARANCE,
    left: target.left - CLEARANCE,
    width: target.width + CLEARANCE * 2,
    height: target.height + CLEARANCE * 2,
  }
  const ranked = CORNERS.map((corner, order) => {
    const box = cornerBox(corner, viewport, card)
    const d = Math.hypot(box.left + box.width / 2 - centre.x, box.top + box.height / 2 - centre.y)
    return { corner, box, d, order }
  }).sort((a, b) => b.d - a.d || a.order - b.order)

  return (ranked.find((c) => !intersects(c.box, padded)) ?? ranked[0]).corner
}
