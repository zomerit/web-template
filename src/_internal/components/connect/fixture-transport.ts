import type { Connection, ConnectTransport, ConsentRequest } from '@internal/lib'

/** A connect api in memory, for the kit's tests and the UI Kit site's examples. */
export function fixtureConnectTransport(overrides: { request?: Partial<ConsentRequest>; connections?: Connection[] } = {}) {
  const request: ConsentRequest = {
    id: 'req-1',
    appTitle: 'Tasks',
    consentNote: "It can't delete anything.",
    client: { name: 'Claude', source: 'document', documentHost: 'claude.ai' },
    redirect: { host: 'claude.ai', local: false },
    scopes: [
      { name: 'read', label: 'Read your tasks' },
      { name: 'write', label: 'Change your tasks' },
    ],
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    decided: false,
    expired: false,
    ...overrides.request,
  }
  let connections: Connection[] = overrides.connections ?? [
    {
      id: 'g1',
      kind: 'oauth',
      name: 'Claude',
      clientHost: 'claude.ai',
      scopes: ['read', 'write'],
      createdAt: '2026-12-14T10:00:00Z',
      lastUsedAt: null,
      expiresAt: null,
    },
  ]
  const transport = {
    request: async (_id: string) => request,
    approve: async (_id: string, scopes: string[]) => ({
      redirectUrl: `https://claude.ai/cb?code=c&scopes=${scopes.join('+')}`,
    }),
    deny: async (_id: string) => ({ redirectUrl: 'https://claude.ai/cb?error=access_denied' }),
    server: async () => ({
      mcpUrl: 'https://mcp.tasks.test/mcp',
      appTitle: 'Tasks',
      scopes: request.scopes,
      tools: [{ name: 'list_tasks', title: 'List tasks', scope: 'read' }],
    }),
    connections: async () => connections,
    end: async (id: string) => {
      connections = connections.filter((c) => c.id !== id)
    },
    createPersonalToken: async (body: { name: string; scopes: string[]; expiresInDays: number }) => {
      const connection: Connection = {
        id: 'p1',
        kind: 'personal',
        name: body.name,
        clientHost: null,
        scopes: body.scopes,
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
        expiresAt: new Date(Date.now() + body.expiresInDays * 86_400_000).toISOString(),
      }
      connections = [connection, ...connections]
      return { token: 'tsk_pat_secret', connection }
    },
  } satisfies ConnectTransport
  return transport
}
