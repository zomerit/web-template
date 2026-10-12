/**
 * Plays an encoded clip (e.g. base64 MP3 from the AI service's speech) through an `<audio>`
 * element. `done` settles when it ends, is stopped, or fails; `stop()` cuts it off at once.
 * Start it from a user gesture the first time: browsers block audio that nothing asked for.
 */
export function playAudio(src: { base64: string; contentType: string }): { done: Promise<void>; stop(): void } {
  const audio = new Audio(`data:${src.contentType};base64,${src.base64}`)
  let finish: () => void = () => {}
  const done = new Promise<void>((resolve) => {
    finish = resolve
  })
  const end = () => {
    audio.onended = audio.onerror = null
    finish()
  }
  audio.onended = end
  audio.onerror = end
  void audio.play().catch(end)
  return {
    done,
    stop() {
      audio.pause()
      audio.removeAttribute('src')
      end()
    },
  }
}
