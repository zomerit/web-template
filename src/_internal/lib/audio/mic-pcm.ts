import { startAudio } from './audio-io'

/**
 * The microphone as 16 kHz mono PCM16, in 20 ms chunks, with its level for a meter or a VAD.
 * **Call it from the click handler** that starts listening (Safari starts audio only from a
 * gesture). Throws `AudioStartError` with a `reason` (`denied`, `no-device`, `unsupported`).
 */
export async function startMicPcm(opts: {
  sampleRate: 16000
  onChunk: (pcm: Int16Array) => void
  onLevel?: (rms: number) => void
}): Promise<{ stop(): Promise<void>; mute(muted: boolean): void }> {
  const io = await startAudio({ onFrame: opts.onChunk, onLevel: (level) => opts.onLevel?.(level) })
  return { stop: () => io.close(), mute: (muted) => io.mute(muted) }
}
