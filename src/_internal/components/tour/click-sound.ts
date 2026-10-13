// RFC 0126 §12 — a short, soft click made in the browser: no audio file, nothing to license.
// Browsers allow sound only after a gesture, so `unlock()` is called from the Start button.

const SOUND_KEY = 'tour:sound'

export type ClickSound = {
  unlock(): void
  play(): void
  muted(): boolean
  setMuted(muted: boolean): void
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === 'off'
  } catch {
    return false
  }
}

export function createClickSound(): ClickSound {
  let context: AudioContext | null = null
  let noise: AudioBuffer | null = null
  let isMuted = readMuted()

  return {
    unlock() {
      if (context || isMuted) return
      const Ctor =
        (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
        (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      try {
        context = new Ctor()
        const length = Math.floor(context.sampleRate * 0.025)
        noise = context.createBuffer(1, length, context.sampleRate)
        const data = noise.getChannelData(0)
        // White noise for a click's texture — not a secret, so any generator will do.
        // eslint-disable-next-line sonarjs/pseudo-random
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
      } catch {
        context = null
      }
    },
    play() {
      if (isMuted || !context || !noise || context.state !== 'running') return
      const now = context.currentTime
      const source = context.createBufferSource()
      source.buffer = noise
      const filter = context.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 2500
      filter.Q.value = 1.2
      const gain = context.createGain()
      gain.gain.setValueAtTime(0.15, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025)
      source.connect(filter).connect(gain).connect(context.destination)
      source.start(now)
    },
    muted: () => isMuted,
    setMuted(muted) {
      isMuted = muted
      try {
        if (muted) localStorage.setItem(SOUND_KEY, 'off')
        else localStorage.removeItem(SOUND_KEY)
      } catch {
        // Storage blocked: the choice lasts for this page only.
      }
    },
  }
}
