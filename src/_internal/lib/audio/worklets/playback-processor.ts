import { PLAYBACK_RATE, PcmRing, Resampler, int16ToFloat } from '../audio-dsp'

// Runs on the audio thread: 24 kHz PCM16 arrives by message, is resampled to the context rate into
// a ring, and played from it. `flush` empties the ring on the spot (barge-in). It reports
// `playing` / `idle` so the bar can show the voice speaking.

/** Messages this processor accepts. */
export type PlaybackCommand = { type: 'pcm'; pcm: Int16Array } | { type: 'flush' }
/** Messages this processor posts. */
export type PlaybackMessage = { type: 'state'; playing: boolean }

/** How much audio must be queued before playback starts, to ride out network jitter. */
const PRIME_SECONDS = 0.08
/** The ring holds at most this much; older audio is dropped past it. */
const MAX_SECONDS = 30

class PlaybackProcessor extends AudioWorkletProcessor {
  private readonly resampler = new Resampler(PLAYBACK_RATE, sampleRate)
  private readonly ring = new PcmRing(Math.round(sampleRate * MAX_SECONDS))
  private readonly primeSamples = Math.round(sampleRate * PRIME_SECONDS)
  private primed = false
  private playing = false

  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<PlaybackCommand>) => {
      if (e.data.type === 'pcm') this.ring.write(this.resampler.process(int16ToFloat(e.data.pcm)))
      else if (e.data.type === 'flush') {
        this.ring.clear()
        this.primed = false
        this.setPlaying(false)
      }
    }
  }

  // A worklet node stays alive only while process() returns true, so it never varies.
  // eslint-disable-next-line sonarjs/no-invariant-returns
  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0]
    if (!out?.[0]) return true
    if (!this.primed && this.ring.size >= this.primeSamples) this.primed = true

    const filled = this.primed ? this.ring.read(out[0]) : 0
    out[0].fill(0, filled)
    // Mono into however many channels the destination has.
    for (let c = 1; c < out.length; c++) out[c].set(out[0])

    if (this.primed && this.ring.size === 0 && filled < out[0].length) this.primed = false // underrun: re-prime
    this.setPlaying(filled > 0)
    return true
  }

  private setPlaying(playing: boolean) {
    if (playing === this.playing) return
    this.playing = playing
    const message: PlaybackMessage = { type: 'state', playing }
    this.port.postMessage(message)
  }
}

registerProcessor('voice-playback', PlaybackProcessor)
