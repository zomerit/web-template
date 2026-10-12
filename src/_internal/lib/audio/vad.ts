/**
 * A voice-activity detector over mic levels (the `onLevel` RMS, about 20 a second). It says
 * `speech` once the level stays above `threshold` for `attackMs`, and `silence` once it has
 * stayed below for `hangMs` — `null` while nothing changed. Talk uses it to end a turn after a
 * pause and to stop a spoken reply when the user starts talking (barge-in).
 */
export function createVad(opts: { threshold?: number; attackMs?: number; hangMs?: number; now?: () => number } = {}) {
  const threshold = opts.threshold ?? 0.02
  const attackMs = opts.attackMs ?? 300
  const hangMs = opts.hangMs ?? 1000
  const now = opts.now ?? (() => performance.now())
  let speaking = false
  let loudSince: number | null = null
  let quietSince: number | null = null

  return {
    push(level: number): 'speech' | 'silence' | null {
      const t = now()
      if (level >= threshold) {
        quietSince = null
        loudSince ??= t
        if (!speaking && t - loudSince >= attackMs) {
          speaking = true
          return 'speech'
        }
        return null
      }
      loudSince = null
      quietSince ??= t
      if (speaking && t - quietSince >= hangMs) {
        speaking = false
        return 'silence'
      }
      return null
    },
    get speaking() {
      return speaking
    },
  }
}
