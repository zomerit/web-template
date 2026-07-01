/// <reference types="vite/client" />
import type { ProxyOptions } from 'vite'

// Support both Node.js (Vite config) and browser contexts
// In Node.js: use process.env, in browser: use import.meta.env
const getEnvVar = (key: string): string | undefined => {
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key]
  }
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    return import.meta.env[key]
  }
  return undefined
}

export const API_PROXY_TARGET = getEnvVar('VITE_API_BASE_URL') || 'http://localhost:3400'

const proxyConfig: Record<string, string | ProxyOptions> = {
  '/api': {
    target: API_PROXY_TARGET,
    changeOrigin: true,
    secure: false,
    // Long-running endpoints (e.g. create-project) can take several minutes.
    // Increase proxy timeouts so Vite dev server doesn't cut the connection.
    timeout: 10 * 60_000,
    proxyTimeout: 10 * 60_000,
  },
}

export default proxyConfig
