import type { Command } from './types'

/**
 * Case-insensitive subsequence match over label + keywords. Not a fuzzy-search
 * library — deliberately simple for filtering a few dozen static commands.
 * Returns 0 for no match; higher is better.
 */
export function scoreCommand(query: string, command: Command): number {
  const q = query.trim().toLowerCase()
  if (!q) return 1

  const haystacks = [command.label, ...(command.keywords ?? [])].map((h) => h.toLowerCase())
  let best = 0
  for (const haystack of haystacks) {
    const score = scoreAgainst(q, haystack)
    if (score > best) best = score
  }
  return best
}

function scoreAgainst(query: string, haystack: string): number {
  if (haystack === query) return 100
  if (haystack.startsWith(query)) return 80
  const wordStart = haystack.split(/\s+/).some((word) => word.startsWith(query))
  if (wordStart) return 60
  if (haystack.includes(query)) return 40
  return isSubsequence(query, haystack) ? 10 : 0
}

function isSubsequence(query: string, haystack: string): boolean {
  let i = 0
  for (let j = 0; j < haystack.length && i < query.length; j++) {
    if (haystack[j] === query[i]) i++
  }
  return i === query.length
}

/** Sorts by score (stable within equal scores, preserving registration order). Empty query returns all. */
export function filterCommands(query: string, commands: Command[]): Command[] {
  return commands
    .map((command, index) => ({ command, index, score: scoreCommand(query, command) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.command)
}
