import { afterEach, describe, expect, it, vi } from 'vitest'
import { playAudio } from './play-audio'

class FakeAudio {
  static last: FakeAudio
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  paused = false
  readonly src: string
  constructor(src: string) {
    this.src = src
    FakeAudio.last = this
  }
  play() {
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
  removeAttribute() {}
}

afterEach(() => vi.unstubAllGlobals())

describe('playAudio', () => {
  it('plays a data URL and settles when it ends', async () => {
    vi.stubGlobal('Audio', FakeAudio)
    const playing = playAudio({ base64: 'AAA=', contentType: 'audio/mpeg' })
    expect(FakeAudio.last.src).toBe('data:audio/mpeg;base64,AAA=')
    FakeAudio.last.onended?.()
    await expect(playing.done).resolves.toBeUndefined()
  })

  it('stops at once', async () => {
    vi.stubGlobal('Audio', FakeAudio)
    const playing = playAudio({ base64: 'AAA=', contentType: 'audio/mpeg' })
    playing.stop()
    expect(FakeAudio.last.paused).toBe(true)
    await expect(playing.done).resolves.toBeUndefined()
  })
})
