// Vite bundles each AudioWorklet processor as its own file (the worklet scope cannot import from
// the app bundle) and hands back its URL. Kept in a file of its own so tests can stub it.
import captureUrl from './worklets/capture-processor.ts?worker&url'
import playbackUrl from './worklets/playback-processor.ts?worker&url'

export { captureUrl, playbackUrl }
