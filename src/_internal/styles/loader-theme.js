// Loaded by a classic `<script src>` in index.html's head (`scripts/loader-theme-plugin.ts`), ahead
// of the boot loader, so the very first paint is already in the theme the app will open in. It
// resolves the theme exactly as `ThemeProvider` does — the stored pick, else the OS setting — and
// sets the same `.dark` class the provider later owns, so nothing flips when React mounts. Plain
// ES5 with no imports: it runs as a blocking classic script before any module has loaded. A file,
// not inline, so a Content-Security-Policy of `script-src 'self'` lets it run.
;(function () {
  var stored = null
  try {
    stored = localStorage.getItem('theme')
  } catch (e) {
    // storage blocked — follow the OS setting
  }
  var dark =
    stored === 'dark' ||
    (stored !== 'light' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)

  // The status bar follows `theme-color` (an installed iOS app paints the band above the page
  // with it, Android its system bar), and index.html's is fixed to the light surface — so a dark
  // loader would sit under a white band until React mounts and `syncThemeColorMeta` takes over.
  // Same colours as loader.css's fallbacks: the loader's own background, before the theme loads.
  var meta = document.querySelector('meta[name="theme-color"]:not([media])')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = dark ? '#18181b' : '#ffffff'

  // The boot loader's logo (loader.css reads `--app-splash-logo`): the splash logo drawn for this
  // theme (made on the Icons page), else — an app that has none yet — the plain app icon. Set once
  // the file has loaded, so the logo appears whole rather than a missing-image gap.
  // The app's own base (RFC 0117): the build replaces __BASE_URL__ with `/` or `/<name>/`.
  var base = '__BASE_URL__'
  var root = document.documentElement
  function useLogo(src) {
    root.style.setProperty('--app-splash-logo', 'url("' + src + '")')
  }
  var splash = new Image()
  splash.onload = function () {
    useLogo(splash.src)
  }
  splash.onerror = function () {
    useLogo(base + 'android-chrome-512x512.png')
  }
  splash.src = base + (dark ? 'splash-logo-dark.png' : 'splash-logo-light.png')
})()
