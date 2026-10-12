// RFC 0113 §6.1 — the audio maths behind the Voice bar, kept pure so it can be tested without a
// browser: sample-rate conversion, Float32 ↔ Int16, 20 ms framing, a playback ring and a level
// meter. The AudioWorklet processors in ./worklets are thin shells around these.

/** What the api speaks: 16 kHz mono PCM16 in, 24 kHz mono PCM16 out. */
export const CAPTURE_RATE = 16_000
export const PLAYBACK_RATE = 24_000
/** 20 ms of 16 kHz audio. */
export const FRAME_SAMPLES = 320

export function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length)
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]))
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff)
  }
  return out
}

export function int16ToFloat(input: Int16Array): Float32Array {
  const out = new Float32Array(input.length)
  for (let i = 0; i < input.length; i++) out[i] = input[i] / (input[i] < 0 ? 0x8000 : 0x7fff)
  return out
}

/**
 * Streaming linear-interpolation resampler. Linear is plenty for speech and costs almost nothing
 * on the audio thread. State carries across `process` calls, so the output does not depend on how
 * the input happened to be chunked (render quanta are 128 frames).
 */
export class Resampler {
  private readonly step: number
  private pos = 0
  private last = 0

  constructor(inRate: number, outRate: number) {
    this.step = inRate / outRate
  }

  process(input: Float32Array): Float32Array {
    if (input.length === 0) return new Float32Array(0)
    // Virtual stream: the previous call's last sample, then this call's input.
    const out: number[] = []
    const at = (i: number) => (i === 0 ? this.last : input[i - 1])
    const end = input.length // highest valid virtual index
    while (this.pos + 1 <= end) {
      const i = Math.floor(this.pos)
      const frac = this.pos - i
      const a = at(i)
      const b = at(i + 1)
      out.push(a + (b - a) * frac)
      this.pos += this.step
    }
    this.pos -= end
    this.last = input[input.length - 1]
    return Float32Array.from(out)
  }
}

/** Collects samples into fixed-size frames. */
export class Framer {
  private buf = new Int16Array(0)
  private readonly size: number

  constructor(size = FRAME_SAMPLES) {
    this.size = size
  }

  push(samples: Int16Array): Int16Array[] {
    const merged = new Int16Array(this.buf.length + samples.length)
    merged.set(this.buf)
    merged.set(samples, this.buf.length)
    const frames: Int16Array[] = []
    let offset = 0
    while (merged.length - offset >= this.size) {
      frames.push(merged.slice(offset, offset + this.size))
      offset += this.size
    }
    this.buf = merged.slice(offset)
    return frames
  }
}

/** Root-mean-square level of a block, 0..1. */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

/** A bounded FIFO of playback samples: overflow drops the oldest audio, so latency can never grow without limit. */
export class PcmRing {
  private readonly data: Float32Array
  private head = 0
  private count = 0

  constructor(capacity: number) {
    this.data = new Float32Array(capacity)
  }

  get size(): number {
    return this.count
  }

  write(samples: Float32Array): void {
    const cap = this.data.length
    // Only the newest `cap` samples can survive a write bigger than the ring.
    const from = Math.max(0, samples.length - cap)
    const overflow = this.count + (samples.length - from) - cap
    if (overflow > 0) {
      this.head = (this.head + overflow) % cap
      this.count -= overflow
    }
    for (let i = from; i < samples.length; i++) {
      this.data[(this.head + this.count) % cap] = samples[i]
      this.count++
    }
  }

  /** Fill `out` with queued samples; returns how many it filled (the rest is left untouched). */
  read(out: Float32Array): number {
    const n = Math.min(out.length, this.count)
    for (let i = 0; i < n; i++) out[i] = this.data[(this.head + i) % this.data.length]
    this.head = (this.head + n) % this.data.length
    this.count -= n
    return n
  }

  clear(): void {
    this.head = 0
    this.count = 0
  }
}
