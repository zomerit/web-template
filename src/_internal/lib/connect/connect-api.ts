import { getApiBase } from '../session-refresh'
import { getToken } from '../session-token'

// RFC 0153 §8 — the platform's AI connectors api, for the kit's consent page and Connected apps panel.
// Raw fetch, not the app's generated client: `_internal` can't import it.

export type ConnectScope = { name: string; label: string }

export type ConsentRequest = {
  id: string
  appTitle: string
  consentNote: string | null
  client: { name: string; source: 'document' | 'registered'; documentHost: string | null }
  redirect: { host: string; local: boolean }
  scopes: ConnectScope[]
  expiresAt: string
  decided: boolean
  expired: boolean
}

export type ConnectServer = {
  mcpUrl: string
  appTitle: string
  scopes: ConnectScope[]
  tools: { name: string; title: string; scope: string }[]
}

export type Connection = {
  id: string
  kind: 'oauth' | 'personal'
  name: string
  clientHost: string | null
  scopes: string[]
  createdAt: string
  lastUsedAt: string | null
  expiresAt: string | null
}

export class ConnectApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ConnectApiError'
    this.status = status
  }
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken()
  const response = await fetch(`${getApiBase()}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    let message = text
    try {
      const parsed = JSON.parse(text) as { error_description?: string; message?: string; error?: string }
      message = parsed.error_description ?? parsed.message ?? parsed.error ?? text
    } catch {
      // plain text
    }
    throw new ConnectApiError(message || `Request failed (${response.status})`, response.status)
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

/** What the kit's two screens call. Swap it in tests with a fake of the same shape. */
export type ConnectTransport = {
  request(id: string): Promise<ConsentRequest>
  approve(id: string, scopes: string[]): Promise<{ redirectUrl: string }>
  deny(id: string): Promise<{ redirectUrl: string }>
  server(): Promise<ConnectServer>
  connections(): Promise<Connection[]>
  end(id: string): Promise<void>
  createPersonalToken(body: { name: string; scopes: string[]; expiresInDays: number }): Promise<{
    token: string
    connection: Connection
  }>
}

export const connectApi: ConnectTransport = {
  request: (id) => call(`/oauth/requests/${encodeURIComponent(id)}`),
  approve: (id, scopes) => call(`/oauth/requests/${encodeURIComponent(id)}/approve`, { method: 'POST', body: { scopes } }),
  deny: (id) => call(`/oauth/requests/${encodeURIComponent(id)}/deny`, { method: 'POST' }),
  server: () => call('/oauth/server'),
  connections: () => call('/oauth/connections'),
  end: (id) => call(`/oauth/connections/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createPersonalToken: (body) => call('/oauth/personal-tokens', { method: 'POST', body }),
}
