import { describe, expect, it } from 'vitest'
import { FRAME_SAMPLES, Framer, PcmRing, Resampler, floatToInt16, int16ToFloat, rms } from './audio-dsp'

const sine = (n: number, rate: number, hz: number) =>
  Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / rate))

describe('floatToInt16 / int16ToFloat', () => {
  it('maps full scale to the Int16 extremes and clamps what overshoots', () => {
    expect(Array.from(floatToInt16(Float32Array.of(0, 1, -1, 2, -2, 0.5)))).toEqual([
      0, 32767, -32768, 32767, -32768, 16384,
    ])
  })

  it('round-trips within one Int16 step', () => {
    const input = sine(200, 16000, 440)
    const back = int16ToFloat(floatToInt16(input))
    for (let i = 0; i < input.length; i++) expect(Math.abs(back[i] - input[i])).toBeLessThan(1 / 16000)
  })
})

describe('Resampler', () => {
  it('turns 48 kHz into a third as many 16 kHz samples', () => {
    const out = new Resampler(48000, 16000).process(sine(4800, 48000, 440))
    expect(Math.abs(out.length - 1600)).toBeLessThanOrEqual(1)
  })

  it('turns 24 kHz into twice as many 48 kHz samples (playback upsampling)', () => {
    const out = new Resampler(24000, 48000).process(sine(2400, 24000, 300))
    expect(Math.abs(out.length - 4800)).toBeLessThanOrEqual(2)
  })

  it('keeps a constant level constant', () => {
    const out = new Resampler(44100, 16000).process(new Float32Array(4410).fill(0.25))
    // The first output sits on the resampler's zero initial state; everything after is the signal.
    for (const v of out.subarray(2)) expect(v).toBeCloseTo(0.25, 5)
  })

  it('keeps a tone’s pitch and level', () => {
    const out = new Resampler(48000, 16000).process(sine(48000, 48000, 440))
    expect(rms(out.subarray(10))).toBeCloseTo(0.5 / Math.SQRT2, 1)
    let crossings = 0
    for (let i = 11; i < out.length; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++
    expect(crossings).toBeGreaterThanOrEqual(438)
    expect(crossings).toBeLessThanOrEqual(441)
  })

  it('gives the same output however the input is chunked into render quanta', () => {
    const input = sine(4800, 48000, 523)
    const whole = new Resampler(48000, 16000).process(input)
    const chunked = new Resampler(48000, 16000)
    const parts: Float32Array[] = []
    for (let i = 0; i < input.length; i += 128) parts.push(chunked.process(input.subarray(i, i + 128)))
    const joined = Float32Array.from(parts.flatMap((p) => Array.from(p)))
    expect(joined.length).toBe(whole.length)
    for (let i = 0; i < whole.length; i++) expect(joined[i]).toBeCloseTo(whole[i], 6)
  })

  it('handles an empty block and a non-integer ratio', () => {
    const r = new Resampler(44100, 16000)
    expect(r.process(new Float32Array(0)).length).toBe(0)
    expect(Math.abs(r.process(new Float32Array(44100)).length - 16000)).toBeLessThanOrEqual(1)
  })
})

describe('Framer', () => {
  it('emits exact 20 ms frames and keeps the remainder for the next push', () => {
    const framer = new Framer()
    expect(framer.push(new Int16Array(300))).toHaveLength(0)
    const frames = framer.push(new Int16Array(700))
    expect(frames.map((f) => f.length)).toEqual([FRAME_SAMPLES, FRAME_SAMPLES, FRAME_SAMPLES])
    // 1000 samples in, 960 out: 40 left over.
    expect(framer.push(new Int16Array(280))).toHaveLength(1)
  })

  it('keeps sample order across pushes', () => {
    const framer = new Framer(4)
    const out = [...framer.push(Int16Array.of(1, 2, 3)), ...framer.push(Int16Array.of(4, 5, 6, 7, 8))]
    expect(out.map((f) => Array.from(f))).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
    ])
  })
})

describe('rms', () => {
  it('reads silence as 0 and a full-scale square wave as 1', () => {
    expect(rms(new Float32Array(10))).toBe(0)
    expect(rms(Float32Array.of(1, -1, 1, -1))).toBe(1)
    expect(rms(new Float32Array(0))).toBe(0)
  })
})

describe('PcmRing', () => {
  it('reads back what was written, in order, and reports a short read', () => {
    const ring = new PcmRing(8)
    ring.write(Float32Array.of(1, 2, 3))
    const out = new Float32Array(5)
    expect(ring.read(out)).toBe(3)
    expect(Array.from(out.subarray(0, 3))).toEqual([1, 2, 3])
    expect(ring.size).toBe(0)
  })

  it('drops the oldest audio when it overflows, rather than growing latency', () => {
    const ring = new PcmRing(4)
    ring.write(Float32Array.of(1, 2, 3))
    ring.write(Float32Array.of(4, 5, 6))
    const out = new Float32Array(4)
    expect(ring.read(out)).toBe(4)
    expect(Array.from(out)).toEqual([3, 4, 5, 6])
  })

  it('keeps only the newest samples of a write larger than itself', () => {
    const ring = new PcmRing(3)
    ring.write(Float32Array.of(1, 2, 3, 4, 5))
    const out = new Float32Array(3)
    ring.read(out)
    expect(Array.from(out)).toEqual([3, 4, 5])
  })

  it('wraps around and empties on clear', () => {
    const ring = new PcmRing(4)
    ring.write(Float32Array.of(1, 2, 3))
    ring.read(new Float32Array(2))
    ring.write(Float32Array.of(4, 5, 6))
    const out = new Float32Array(4)
    expect(ring.read(out)).toBe(4)
    expect(Array.from(out)).toEqual([3, 4, 5, 6])
    ring.write(Float32Array.of(9))
    ring.clear()
    expect(ring.size).toBe(0)
    expect(ring.read(new Float32Array(1))).toBe(0)
  })
})
