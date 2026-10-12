import { CAPTURE_RATE, FRAME_SAMPLES, Framer, Resampler, floatToInt16, rms } from '../audio-dsp'

// Runs on the audio thread: the mic at the context's rate in, 20 ms frames of 16 kHz PCM16 out
// (posted to the main thread), plus a level reading ~20 times a second for the meter.

/** Messages this processor posts. */
export type CaptureMessage = { type: 'frame'; pcm: Int16Array } | { type: 'level'; value: number }

class CaptureProcessor extends AudioWorkletProcessor {
  private readonly resampler = new Resampler(sampleRate, CAPTURE_RATE)
  private readonly framer = new Framer(FRAME_SAMPLES)
  private levelSum = 0
  private levelCount = 0
  private readonly levelEvery = Math.round(sampleRate / 20)

  // A worklet node stays alive only while process() returns true, so it never varies.
  // eslint-disable-next-line sonarjs/no-invariant-returns
  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0]
    if (!channel) return true

    this.levelSum += rms(channel) ** 2 * channel.length
    this.levelCount += channel.length
    if (this.levelCount >= this.levelEvery) {
      const message: CaptureMessage = { type: 'level', value: Math.sqrt(this.levelSum / this.levelCount) }
      this.port.postMessage(message)
      this.levelSum = 0
      this.levelCount = 0
    }

    for (const frame of this.framer.push(floatToInt16(this.resampler.process(channel)))) {
      const message: CaptureMessage = { type: 'frame', pcm: frame }
      this.port.postMessage(message, [frame.buffer])
    }
    return true
  }
}

registerProcessor('voice-capture', CaptureProcessor)
