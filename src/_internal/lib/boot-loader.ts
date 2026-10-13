// The boot loader (`#app-loader`, `styles/loader.css`) covers the app from first paint until the
// app has something real to show. `bootstrap()` keeps it up through `appInit`; an app whose first
// screen still waits on data it loads *after* mount (the open record, the viewer's access) holds
// it a little longer with `holdBootLoader`, so the user sees the app's icon hand over to a
// finished screen instead of to a page of spinners.
//
// A hold never outlasts HOLD_CAP_MS: past that the app's own loading and error states are more
// useful than a loader that says nothing about what is slow.

const LOADER_ID = 'app-loader'
const HOLD_CAP_MS = 20_000
const FADE_MS = 300

let pending = 0
let mounted = false
let done = false
let gone: Array<() => void> = []

function hide() {
  if (done) return
  done = true
  for (const resolve of gone) resolve()
  gone = []
  const loader = document.getElementById(LOADER_ID)
  loader?.classList.add('hidden')
  setTimeout(() => loader?.remove(), FADE_MS)
}

function settle() {
  if (mounted && pending === 0) hide()
}

// Keeps the boot loader up until `work` settles (resolved or rejected — a failure is the page's
// to show). Call it during the first render's effects — `useEffect` in `App` or a hook it runs —
// so the hold is in before `bootstrap()` looks. Once the loader has gone this does nothing: it
// never brings it back for a later load.
export function holdBootLoader(work: Promise<unknown>): void {
  if (done) return
  pending++
  let released = false
  const release = () => {
    if (released) return
    released = true
    pending--
    settle()
  }
  work.then(release, release)
}

// Called by `bootstrap()` once the first render's effects have run (so every hold the app placed
// on mount is counted). Hides the loader now, or when the last hold settles.
export function bootLoaderMounted(): void {
  if (mounted) return
  mounted = true
  settle()
  setTimeout(hide, HOLD_CAP_MS)
}

// Resolves once the boot loader has handed over to the app (at once when there never was one).
// Something that should only start on a finished screen — a first-run tour (RFC 0126) — waits on it.
export function whenBootLoaderGone(): Promise<void> {
  if (done || typeof document === 'undefined' || !document.getElementById(LOADER_ID)) return Promise.resolve()
  return new Promise((resolve) => gone.push(resolve))
}

// Tests only.
export function resetBootLoader(): void {
  gone = []
  pending = 0
  mounted = false
  done = false
}
