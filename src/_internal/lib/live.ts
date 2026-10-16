import { useEffect, useRef, useState } from 'react'
import { getApiBase } from './session-refresh'
import { getToken, isServiceOn } from './session-token'

// RFC 0134 §6 — the browser half of Live updates. One connection per page, shared by every
// subscription: a ticket from the app's api names the channels this person may hear, the socket
// (AppSync Events on Rehearsal and Live, the api's own on the Build Server — same protocol) delivers
// their events, and a dropped connection comes back by itself and tells each subscription to refetch.

export type LiveStatus = 'connecting' | 'live' | 'offline'
type Options = { onReconnect?: () => void }
type Sub = {
  key: number
  channel: string
  onEvent: (event: unknown) => void
  onReconnect?: () => void
  status: LiveStatus
  listeners: Set<(status: LiveStatus) => void>
  subscribed: boolean
}
type TicketAnswer = {
  ticket: string
  expiresAt: number
  url: string
  allowed: Record<string, string>
  denied: string[]
}

const BACKOFF_MS = [1_000, 2_000, 5_000, 10_000, 30_000]
const RENEW_BEFORE_MS = 60_000
const IDLE_CLOSE_MS = 30_000

const subs = new Map<number, Sub>()
let nextKey = 1
let socket: WebSocket | null = null
let ticket: TicketAnswer | null = null
let acked = false
let attempt = 0
let hadConnection = false
let refreshing: Promise<void> | null = null
let renewTimer: ReturnType<typeof setTimeout> | undefined
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let idleTimer: ReturnType<typeof setTimeout> | undefined
let watchdog: ReturnType<typeof setTimeout> | undefined
let keepAliveMs = 300_000

function setStatus(sub: Sub, status: LiveStatus) {
  if (sub.status === status) return
  sub.status = status
  for (const listener of sub.listeners) listener(status)
}

function b64url(text: string): string {
  let out = btoa(unescape(encodeURIComponent(text)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
  while (out.endsWith('=')) out = out.slice(0, -1)
  return out
}

/** The `host` AppSync expects in the auth header: the Event API's http host, or this page's for the local socket. */
function authHost(url: string): string {
  const host = new URL(url).host
  return host.includes('appsync-realtime-api') ? host.replace('appsync-realtime-api', 'appsync-api') : host
}

function auth() {
  return ticket ? { host: authHost(ticket.url), Authorization: ticket.ticket } : {}
}

async function requestTicket(): Promise<void> {
  const channels = [...new Set([...subs.values()].map((s) => s.channel))]
  if (channels.length === 0) return
  const token = getToken()
  const response = await fetch(`${getApiBase()}/_live/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ channels: channels.slice(0, 20) }),
  })
  if (!response.ok) throw new Error(`live tickets answered ${response.status}`)
  const previousUrl = ticket?.url
  ticket = (await response.json()) as TicketAnswer
  for (const name of ticket.denied) {
    if (import.meta.env.DEV) console.warn(`[live] not allowed to listen to "${name}"`)
    for (const sub of subs.values()) if (sub.channel === name) setStatus(sub, 'offline')
  }
  clearTimeout(renewTimer)
  renewTimer = setTimeout(() => void refresh(), Math.max(5_000, ticket.expiresAt - Date.now() - RENEW_BEFORE_MS))
  if (!socket || previousUrl !== ticket.url) connect()
  else if (acked) subscribeAll()
}

function refresh(): Promise<void> {
  refreshing ??= requestTicket()
    .catch(() => scheduleReconnect())
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

function send(message: unknown) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

function subscribeAll() {
  if (!ticket) return
  for (const sub of subs.values()) {
    const resolved = ticket.allowed[sub.channel]
    if (!resolved || sub.subscribed) continue
    sub.subscribed = true
    send({ type: 'subscribe', id: String(sub.key), channel: `/live/${resolved}`, authorization: auth() })
  }
}

function armWatchdog() {
  clearTimeout(watchdog)
  watchdog = setTimeout(() => socket?.close(), keepAliveMs * 2)
}

function connect() {
  if (!ticket) return
  socket?.close()
  acked = false
  for (const sub of subs.values()) {
    sub.subscribed = false
    if (ticket.allowed[sub.channel]) setStatus(sub, 'connecting')
  }
  const ws = new WebSocket(ticket.url, ['aws-appsync-event-ws', `header-${b64url(JSON.stringify(auth()))}`])
  socket = ws
  ws.onopen = () => send({ type: 'connection_init' })
  ws.onmessage = (raw) => {
    armWatchdog()
    let message: { type?: string; id?: string; event?: unknown; connectionTimeoutMs?: number }
    try {
      message = JSON.parse(String(raw.data))
    } catch {
      return
    }
    if (message.type === 'connection_ack') {
      acked = true
      attempt = 0
      keepAliveMs = message.connectionTimeoutMs ? message.connectionTimeoutMs / 2 : keepAliveMs
      const reconnected = hadConnection
      hadConnection = true
      subscribeAll()
      if (reconnected) for (const sub of subs.values()) sub.onReconnect?.()
      return
    }
    const sub = message.id ? subs.get(Number(message.id)) : undefined
    if (!sub) return
    if (message.type === 'subscribe_success') setStatus(sub, 'live')
    else if (message.type === 'subscribe_error') setStatus(sub, 'offline')
    else if (message.type === 'data') {
      const event = typeof message.event === 'string' ? safeParse(message.event) : message.event
      sub.onEvent(event)
    }
  }
  ws.onclose = () => {
    if (socket !== ws) return
    socket = null
    acked = false
    clearTimeout(watchdog)
    for (const sub of subs.values()) {
      sub.subscribed = false
      if (sub.status === 'live') setStatus(sub, 'connecting')
    }
    if (subs.size > 0) scheduleReconnect()
  }
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer)
  if (subs.size === 0) return
  const base = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]
  attempt++
  // Jitter only spreads reconnects out; nothing depends on it being unpredictable.
  // eslint-disable-next-line sonarjs/pseudo-random
  const jitter = 0.8 + Math.random() * 0.4
  reconnectTimer = setTimeout(() => {
    ticket = null
    void refresh()
  }, base * jitter)
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    if (subs.size > 0 && !socket) {
      attempt = 0
      clearTimeout(reconnectTimer)
      ticket = null
      void refresh()
    }
  })
}

/**
 * Hear `channel`'s events until the returned function is called. A channel this person may not
 * hear never delivers (its status is `offline`); with Live updates off, nothing connects.
 */
export function subscribe(channel: string, onEvent: (event: unknown) => void, opts: Options = {}): () => void {
  if (!isServiceOn('live')) return () => {}
  clearTimeout(idleTimer)
  const sub: Sub = {
    key: nextKey++,
    channel,
    onEvent,
    onReconnect: opts.onReconnect,
    status: 'connecting',
    listeners: new Set(),
    subscribed: false,
  }
  subs.set(sub.key, sub)
  if (ticket?.allowed[channel] && acked) subscribeAll()
  else void refresh()
  return () => {
    if (!subs.delete(sub.key)) return
    if (sub.subscribed) send({ type: 'unsubscribe', id: String(sub.key) })
    if (subs.size === 0) {
      idleTimer = setTimeout(() => {
        clearTimeout(renewTimer)
        clearTimeout(reconnectTimer)
        const ws = socket
        socket = null
        ticket = null
        hadConnection = false
        ws?.close()
      }, IDLE_CLOSE_MS)
    }
  }
}

/** For `useLive`'s status: listen to one subscription's status. */
function watch(unsubscribeKey: number, listener: (status: LiveStatus) => void): () => void {
  const sub = subs.get(unsubscribeKey)
  if (!sub) return () => {}
  sub.listeners.add(listener)
  queueMicrotask(() => listener(sub.status))
  return () => sub.listeners.delete(listener)
}

/**
 * React to `channel`'s events — usually by fetching again: `useLive(`board/${id}`, refetch, { onReconnect: refetch })`.
 * `null` listens to nothing. `onEvent` may be an inline function: it never resubscribes.
 */
export function useLive(
  channel: string | null,
  onEvent: (event: unknown) => void,
  opts: Options = {}
): { status: LiveStatus } {
  const handlers = useRef({ onEvent, onReconnect: opts.onReconnect })
  const [status, setLiveStatus] = useState<LiveStatus>('connecting')
  const listening = !!channel && isServiceOn('live')
  useEffect(() => {
    handlers.current = { onEvent, onReconnect: opts.onReconnect }
  })
  useEffect(() => {
    if (!channel || !isServiceOn('live')) return
    const before = nextKey
    const stop = subscribe(channel, (event) => handlers.current.onEvent(event), {
      onReconnect: () => handlers.current.onReconnect?.(),
    })
    const unwatch = watch(before, setLiveStatus)
    return () => {
      unwatch()
      stop()
    }
  }, [channel])
  return { status: listening ? status : 'offline' }
}

/** Test seam: forget every subscription and connection. */
export function resetLiveForTests(): void {
  for (const timer of [renewTimer, reconnectTimer, idleTimer, watchdog]) clearTimeout(timer)
  subs.clear()
  socket?.close()
  socket = null
  ticket = null
  acked = false
  attempt = 0
  hadConnection = false
  refreshing = null
}
