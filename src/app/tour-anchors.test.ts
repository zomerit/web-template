import { describe, expect, it } from 'vitest'
// The pure modules, not the components barrel: this runs in a node environment in projects.
import { validateTour } from '@internal/components/tour/define-tour'
import type { Tour, TourStep } from '@internal/components/tour/tour-types'

/**
 * `.claude/web.md` — "Quick help tours" (RFC 0126 §8.3). Every anchor a tour points at must still be
 * in the app's source, so renaming a control fails here instead of silently breaking the tour for
 * users. Text searches: they catch the common case, a rename. The e2e journey per tour is the
 * real guard.
 *
 * The copies of this file (web-studio, web-home, the template) differ only in the tour glob below.
 */

// The tours this app plays. (Vite needs the glob as a literal.)
const tourModules = import.meta.glob<Record<string, unknown>>(['/src/**/*.tour.ts'], { eager: true })

const sources = import.meta.glob<string>(
  ['/src/**/*.{ts,tsx}', '!/src/_internal/**', '!/src/generated/**', '!/src/**/*.test.{ts,tsx}', '!/src/**/*.tour.ts'],
  { query: '?raw', import: 'default', eager: true }
)
const source = Object.values(sources).join('\n')

const isTour = (value: unknown): value is Tour =>
  !!value && typeof value === 'object' && 'id' in value && 'desktop' in value && 'trigger' in value

const tours: { file: string; tour: Tour }[] = Object.entries(tourModules).flatMap(([file, mod]) =>
  Object.values(mod)
    .filter(isTour)
    .map((tour) => ({ file, tour }))
)

/** The kit draws these on its own chrome whatever the app does. */
const KIT_BUILT_INS = /^(nav-drawer|ask|user-menu|(page|sidebar|aside)-actions-more)$/

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const quoted = (text: string) => `['"\`]${escape(text)}['"\`]`
const appears = (pattern: string) => new RegExp(pattern).test(source)

/** Why the anchor can't be found in the source, or null when it can. */
function anchorProblem(anchor: string): string | null {
  if (KIT_BUILT_INS.test(anchor)) return null
  const [kind, ...rest] = anchor.split(':')
  const name = rest.join(':')
  if (rest.length === 0) {
    return appears(`data-tour=${quoted(anchor)}|['"]data-tour['"]\\s*:\\s*${quoted(anchor)}`)
      ? null
      : `no data-tour="${anchor}" in the source`
  }
  if (kind === 'nav') return appears(`href:\\s*${quoted(name)}`) ? null : `no nav item with href '${name}'`
  if (kind === 'page-action' || kind === 'sidebar-action' || kind === 'aside-action')
    return appears(`name:\\s*${quoted(name)}`) ? null : `no action with name '${name}'`
  if (kind === 'panel')
    return appears(`id=${quoted(name)}|id:\\s*${quoted(name)}|${quoted(name)}`) ? null : `no panel id '${name}'`
  // A tree id is often a path built at runtime (`folder/name`): each segment must be in the source.
  if (kind === 'tree')
    return name.split('/').every((part) => appears(quoted(part))) ? null : `no tree item id '${name}'`
  return `unknown kit anchor kind '${kind}'`
}

function stepAnchors(step: TourStep): string[] {
  const anchors: string[] = []
  if (step.target) anchors.push(step.target)
  if (step.before && 'click' in step.before) anchors.push(step.before.click)
  return anchors
}

describe('Quick help tours', () => {
  it('are valid', () => {
    const problems = tours.flatMap(({ tour }) => validateTour(tour))
    expect(problems).toEqual([])
  })

  it('point only at anchors that still exist', () => {
    const problems: string[] = []
    for (const { file, tour } of tours) {
      const versions: [string, TourStep[]][] = [['desktop', tour.desktop]]
      if (tour.mobile) versions.push(['mobile', tour.mobile])
      for (const [variant, steps] of versions) {
        for (const step of steps) {
          for (const anchor of stepAnchors(step)) {
            const problem = anchorProblem(anchor)
            if (problem)
              problems.push(`${file}: tour "${tour.id}", ${variant}, step "${step.id}": ${anchor} — ${problem}`)
          }
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('have unique ids', () => {
    const ids = tours.map(({ tour }) => tour.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  })
})
