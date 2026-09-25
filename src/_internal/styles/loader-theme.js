// Inlined into index.html's head by vite.config.ts's `internalHtml()`, ahead of the boot loader,
// so the very first paint is already in the theme the app will open in. It resolves the theme
// exactly as `ThemeProvider` does — the stored pick, else the OS setting — and sets the same
// `.dark` class the provider later owns, so nothing flips when React mounts. Plain ES5 with no
// imports: it runs as a classic inline script before any module has loaded.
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
})()
