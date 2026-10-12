import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioStartError, startAudio } from './audio-io'
import { FRAME_SAMPLES } from './audio-dsp'

vi.mock('./worklet-urls', () => ({ captureUrl: '/capture.js', playbackUrl: '/playback.js' }))

type Port = { onmessage: ((e: MessageEvent) => void) | null; postMessage: ReturnType<typeof vi.fn> }
const nodes: Record<string, { port: Port; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }> =
  {}
let contexts: FakeContext[] = []
let order: string[] = []

class FakeContext {
  state: 'running' | 'suspended' | 'closed' = 'suspended'
  destination = {}
  static failModules = false
  audioWorklet = {
    addModule: vi.fn(async (url: string) => {
      if (FakeContext.failModules) throw new Error('no such module')
      order.push(`addModule ${url}`)
    }),
  }
  close = vi.fn(async () => void (this.state = 'closed'))
  resume = vi.fn(async () => void (this.state = 'running'))
  constructor() {
    order.push('context')
    contexts.push(this)
  }
  createMediaStreamSource() {
    return chainable()
  }
  createGain() {
    return { ...chainable(), gain: { value: 1 } }
  }
}

type Chainable = { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }
function chainable(): Chainable {
  const node: Chainable = { connect: vi.fn(() => node), disconnect: vi.fn() }
  return node
}

class FakeWorkletNode {
  port: Port = { onmessage: null, postMessage: vi.fn() }
  connect = vi.fn(() => this)
  disconnect = vi.fn()
  constructor(_ctx: unknown, name: string) {
    nodes[name] = this
  }
}

const track = () => ({ enabled: true, stop: vi.fn() })
let tracks: ReturnType<typeof track>[] = []

beforeEach(() => {
  FakeContext.failModules = false
  contexts = []
  order = []
  tracks = [track()]
  for (const k of Object.keys(nodes)) delete nodes[k]
  vi.stubGlobal('AudioContext', FakeContext)
  vi.stubGlobal('AudioWorkletNode', FakeWorkletNode)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: vi.fn(async (c: unknown) => {
        order.push('getUserMedia')
        expect(c).toEqual({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        })
        return { getTracks: () => tracks, getAudioTracks: () => tracks }
      }),
    },
  })
})
afterEach(() => vi.unstubAllGlobals())

const frame = () => new Int16Array(FRAME_SAMPLES)
const post = (name: string, data: unknown) => nodes[name].port.onmessage?.({ data } as MessageEvent)

describe('startAudio (RFC 0113 §6.1)', () => {
  it('creates the AudioContext before anything is awaited, for Safari’s user-gesture rule', async () => {
    const started = startAudio({ onFrame: vi.fn(), onLevel: vi.fn() })
    // Synchronously, in the caller’s click handler — and first, ahead of the mic prompt.
    expect(contexts).toHaveLength(1)
    expect(order[0]).toBe('context')
    await started
    expect(order).toEqual(['context', 'getUserMedia', 'addModule /capture.js', 'addModule /playback.js'])
  })

  it('hands out 20 ms frames and level readings from the capture worklet', async () => {
    const onFrame = vi.fn()
    const onLevel = vi.fn()
    await startAudio({ onFrame, onLevel })
    post('voice-capture', { type: 'frame', pcm: frame() })
    post('voice-capture', { type: 'level', value: 0.3 })
    expect(onFrame).toHaveBeenCalledTimes(1)
    expect(onFrame.mock.calls[0][0]).toHaveLength(FRAME_SAMPLES) // 320 samples at 16 kHz = 20 ms
    expect(onLevel).toHaveBeenCalledWith(0.3)
  })

  it('sends voice audio and flushes to the playback worklet, and reports when it is playing', async () => {
    const onPlayback = vi.fn()
    const audio = await startAudio({ onFrame: vi.fn(), onLevel: vi.fn(), onPlayback })
    const pcm = Int16Array.of(1, 2, 3)
    audio.play(pcm)
    audio.flush()
    expect(nodes['voice-playback'].port.postMessage.mock.calls).toEqual([[{ type: 'pcm', pcm }], [{ type: 'flush' }]])
    post('voice-playback', { type: 'state', playing: true })
    expect(onPlayback).toHaveBeenCalledWith(true)
  })

  it('stops delivering frames and zeroes the meter while muted, and disables the track', async () => {
    const onFrame = vi.fn()
    const onLevel = vi.fn()
    const audio = await startAudio({ onFrame, onLevel })
    audio.mute(true)
    expect(tracks[0].enabled).toBe(false)
    expect(onLevel).toHaveBeenLastCalledWith(0)
    post('voice-capture', { type: 'frame', pcm: frame() })
    post('voice-capture', { type: 'level', value: 0.9 })
    expect(onFrame).not.toHaveBeenCalled()
    expect(onLevel).toHaveBeenLastCalledWith(0)

    audio.mute(false)
    expect(tracks[0].enabled).toBe(true)
    post('voice-capture', { type: 'frame', pcm: frame() })
    expect(onFrame).toHaveBeenCalledTimes(1)
  })

  it('releases the mic and the context on close, once', async () => {
    const audio = await startAudio({ onFrame: vi.fn(), onLevel: vi.fn() })
    await audio.close()
    await audio.close()
    expect(tracks[0].stop).toHaveBeenCalledTimes(1)
    expect(contexts[0].close).toHaveBeenCalledTimes(1)
    expect(nodes['voice-capture'].port.onmessage).toBeNull()
  })

  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'no-device'],
    ['AbortError', 'failed'],
  ])('reports a %s from getUserMedia as "%s" and cleans up', async (name, reason) => {
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      Object.assign(new Error('x'), { name })
    )
    await expect(startAudio({ onFrame: vi.fn(), onLevel: vi.fn() })).rejects.toMatchObject({ reason })
    expect(contexts[0].close).toHaveBeenCalled()
  })

  it('stops the mic if the worklets fail to load', async () => {
    FakeContext.failModules = true
    await expect(startAudio({ onFrame: vi.fn(), onLevel: vi.fn() })).rejects.toBeInstanceOf(AudioStartError)
    expect(tracks[0].stop).toHaveBeenCalled()
    expect(contexts[0].close).toHaveBeenCalled()
  })

  it('is unsupported without AudioContext', async () => {
    vi.stubGlobal('AudioContext', undefined)
    await expect(startAudio({ onFrame: vi.fn(), onLevel: vi.fn() })).rejects.toMatchObject({ reason: 'unsupported' })
  })
})
