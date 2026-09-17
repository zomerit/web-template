import { loadEnv, type Plugin } from 'vite'

/** Published next to `index.html`; the running app polls it to learn a newer build is live. */
const VERSION_FILE = 'version.json'

/**
 * Gives every production build an id and publishes it twice: baked into the bundle as
 * `import.meta.env.VITE_APP_VERSION`, and as `version.json` beside `index.html`. When the two
 * differ, the open tab is running an older build (`installVersionCheck`, `<UpdatePrompt>`).
 *
 * The id is the release commit (`VITE_COMMIT_SHA`, set by a publish) or, for any other build, a
 * fresh build id. Dev servers get neither, so the check stays off there.
 */
export function appVersion(): Plugin {
  let version: string | undefined
  return {
    name: 'app-version',
    apply: 'build',
    config(userConfig, { mode }) {
      const env = loadEnv(mode, userConfig.root ?? process.cwd(), 'VITE_COMMIT_SHA')
      version = env.VITE_COMMIT_SHA || `build-${Date.now().toString(36)}`
      // Vite reads `VITE_*` from process.env after the config hooks run, so this reaches the bundle.
      process.env.VITE_APP_VERSION = version
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: VERSION_FILE, source: JSON.stringify({ version }) })
    },
  }
}
