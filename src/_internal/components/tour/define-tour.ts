import type { Tour, TourStep, TourVariant } from './tour-types'

// Linear: each quantified part is separated by a literal `-`, so there is one way to match.
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_ID = 64

function isKebabId(id: unknown): boolean {
  return typeof id === 'string' && id.length <= MAX_ID && KEBAB.test(id)
}

function isDate(value: unknown): boolean {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

function routeProblem(route: unknown): string | null {
  if (typeof route !== 'string' || !(route.startsWith('/') || route.startsWith('?')))
    return 'must start with "/" or "?"'
  if (route.startsWith('//') || route.includes('://')) return 'must stay inside the app (no full URLs)'
  return null
}

function isAnchor(anchor: unknown): boolean {
  return typeof anchor === 'string' && anchor.trim().length > 0
}

function stepProblems(step: TourStep, where: string): string[] {
  const problems: string[] = []
  if (!isKebabId(step.id))
    problems.push(`${where}: step id "${step.id}" must be kebab-case, at most ${MAX_ID} characters`)
  const at = `${where}, step "${step.id}"`
  if (typeof step.title !== 'string' || !step.title.trim()) problems.push(`${at}: needs a title`)
  if (step.target !== undefined && !isAnchor(step.target)) problems.push(`${at}: target must be a non-empty anchor`)
  if (step.optional && step.target === undefined) problems.push(`${at}: optional needs a target that may be missing`)

  if (step.before) {
    if ('navigate' in step.before) {
      const p = routeProblem(step.before.navigate)
      if (p) problems.push(`${at}: before.navigate ${p}`)
    } else if (!isAnchor(step.before.click)) {
      problems.push(`${at}: before.click must be a non-empty anchor`)
    }
  }

  if (step.after !== undefined) {
    if (step.after === 'click') {
      if (step.target === undefined) problems.push(`${at}: after 'click' needs a target to click`)
    } else {
      const p = routeProblem(step.after.navigate)
      if (p) problems.push(`${at}: after.navigate ${p}`)
    }
  }
  return problems
}

function versionProblems(steps: TourStep[], variant: TourVariant): string[] {
  const where = `${variant} version`
  if (!Array.isArray(steps) || steps.length === 0) return [`${where}: needs at least one step`]
  const problems = steps.flatMap((step) => stepProblems(step, where))
  const seen = new Set<string>()
  for (const step of steps) {
    if (seen.has(step.id)) problems.push(`${where}: step id "${step.id}" is used twice`)
    seen.add(step.id)
  }
  return problems
}

function triggerProblems(tour: Tour): string[] {
  const { trigger } = tour
  if (trigger === 'link') return []
  if ('firstRun' in trigger) {
    return isDate(trigger.firstRun.since) ? [] : [`trigger: firstRun.since "${trigger.firstRun.since}" is not a date`]
  }
  const problems: string[] = []
  const { from, until } = trigger.announce
  if (!isDate(from)) problems.push(`trigger: announce.from "${from}" is not a date`)
  if (until !== undefined) {
    if (!isDate(until)) problems.push(`trigger: announce.until "${until}" is not a date`)
    else if (isDate(from) && Date.parse(until) <= Date.parse(from))
      problems.push('trigger: announce.until must be after announce.from')
  }
  return problems
}

/** Problems with a tour, as sentences naming the version and step. Empty when it is fine. */
export function validateTour(tour: Tour): string[] {
  const problems: string[] = []
  if (!isKebabId(tour.id)) problems.push(`tour id "${tour.id}" must be kebab-case, at most ${MAX_ID} characters`)
  if (typeof tour.title !== 'string' || !tour.title.trim()) problems.push('the tour needs a title')
  if (tour.version !== undefined && !(Number.isInteger(tour.version) && tour.version >= 1 && tour.version <= 1000))
    problems.push('version must be an integer from 1 to 1000')
  problems.push(...triggerProblems(tour))
  problems.push(...versionProblems(tour.desktop, 'desktop'))
  if (tour.mobile !== false) problems.push(...versionProblems(tour.mobile, 'mobile'))
  return problems.map((p) => `Tour "${tour.id}": ${p}`)
}

/**
 * Declares a tour (RFC 0126). Checks it — throwing in development, logging once in production —
 * and returns it unchanged. Put each tour in its own `<id>.tour.ts` file so the anchor check finds it.
 */
export function defineTour(tour: Tour): Tour {
  const problems = validateTour(tour)
  if (problems.length > 0) {
    if (import.meta.env.DEV) throw new Error(problems.join('\n'))
    console.error(problems.join('\n'))
  }
  return tour
}
