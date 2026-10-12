import type { CaptureMessage } from './worklets/capture-processor'
import type { PlaybackCommand, PlaybackMessage } from './worklets/playback-processor'
import { captureUrl, playbackUrl } from './worklet-urls'

// RFC 0113 §6.1 — the browser's half of the audio: the mic out as 20 ms frames of 16 kHz PCM16, the
// voice's 24 kHz PCM16 in through a ring buffer that barge-in can empty.

export type AudioStartFailure = 'denied' | 'no-device' | 'unsupported' | 'failed'

/** Why the microphone could not be opened — the Voice bar says what to do about each. */
export class AudioStartError extends Error {
  readonly reason: AudioStartFailure

  constructor(reason: AudioStartFailure, message: string) {
    super(message)
    this.name = 'AudioStartError'
    this.reason = reason
  }
}

export type AudioIo = {
  /** Queue 24 kHz mono PCM16 from the voice for playback. */
  play(pcm: Int16Array): void
  /** Drop everything queued for playback, now (the user spoke over the voice). */
  flush(): void
  /** Stops mic frames (and the meter) without closing anything. */
  mute(muted: boolean): void
  close(): Promise<void>
}

export type StartAudioOptions = {
  /** One 20 ms frame (320 samples) of 16 kHz mono PCM16. */
  onFrame(pcm: Int16Array): void
  /** Mic level, 0..1, about 20 times a second. */
  onLevel(level: number): void
  /** Whether the voice's audio is audibly playing right now. */
  onPlayback?(playing: boolean): void
}

const MIC_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
}

function describeFailure(err: unknown): AudioStartError {
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new AudioStartError('denied', 'Microphone access was blocked')
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return new AudioStartError('no-device', 'No microphone was found')
  }
  return new AudioStartError('failed', 'The microphone could not be started')
}

/**
 * Open the mic and the speaker. **Call it straight from the click handler**: the `AudioContext` is
 * created before the first `await`, because Safari only lets a context start from a user gesture.
 */
export async function startAudio(options: StartAudioOptions): Promise<AudioIo> {
  if (typeof AudioContext === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new AudioStartError('unsupported', 'This browser cannot do voice')
  }
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  void ctx.resume().catch(() => {})

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: MIC_CONSTRAINTS })
  } catch (err) {
    void ctx.close().catch(() => {})
    throw describeFailure(err)
  }
  const stopMic = () => stream.getTracks().forEach((t) => t.stop())

  try {
    await ctx.audioWorklet.addModule(captureUrl)
    await ctx.audioWorklet.addModule(playbackUrl)
  } catch {
    stopMic()
    void ctx.close().catch(() => {})
    throw new AudioStartError('failed', 'The audio engine could not be started')
  }
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {})

  const source = ctx.createMediaStreamSource(stream)
  // Zero outputs would let some browsers skip the node; a silent gain keeps it pulled.
  const capture = new AudioWorkletNode(ctx, 'voice-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 })
  const silence = ctx.createGain()
  silence.gain.value = 0
  source.connect(capture).connect(silence).connect(ctx.destination)

  const playback = new AudioWorkletNode(ctx, 'voice-playback', {
    numberOfInputs: 0,
    numberOfOutputs: 1,
    outputChannelCount: [1],
  })
  playback.connect(ctx.destination)

  let muted = false
  capture.port.onmessage = (e: MessageEvent<CaptureMessage>) => {
    if (e.data.type === 'frame') {
      if (!muted) options.onFrame(e.data.pcm)
    } else if (e.data.type === 'level') {
      options.onLevel(muted ? 0 : e.data.value)
    }
  }
  playback.port.onmessage = (e: MessageEvent<PlaybackMessage>) => {
    if (e.data.type === 'state') options.onPlayback?.(e.data.playing)
  }

  const send = (command: PlaybackCommand) => playback.port.postMessage(command)
  let closed = false

  return {
    play: (pcm) => send({ type: 'pcm', pcm }),
    flush: () => send({ type: 'flush' }),
    mute: (value) => {
      muted = value
      stream.getAudioTracks().forEach((t) => (t.enabled = !value))
      if (value) options.onLevel(0)
    },
    close: async () => {
      if (closed) return
      closed = true
      capture.port.onmessage = null
      playback.port.onmessage = null
      stopMic()
      source.disconnect()
      capture.disconnect()
      playback.disconnect()
      await ctx.close().catch(() => {})
    },
  }
}
