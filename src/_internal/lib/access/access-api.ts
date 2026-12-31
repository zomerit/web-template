import { getApiBase } from '../session-refresh'
import { getToken } from '../session-token'
import type {
  PeoplePage,
  PeoplePerson,
  PeopleQuery,
  PersonDetail,
} from '../../components/access/people-panel/people-transport'
import type {
  AccessCatalog,
  AccessExplanation,
  AccessMembers,
  EditorAccountStatements,
  EditorRole,
  EditorStatement,
} from './types'

/** Raw fetch, not the app's generated client: `_internal` can't import it. Throws an Error whose message is the api's sentence. */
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
    // The api's guardrail sentences arrive as plain text, a 403 from `x-access` as JSON.
    let message = text
    try {
      const parsed = JSON.parse(text) as { error?: string; message?: string }
      message = parsed.message ?? parsed.error ?? text
    } catch {
      // plain text
    }
    throw new AccessApiError(message || `Request failed (${response.status})`, response.status)
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

export class AccessApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'AccessApiError'
    this.status = status
  }
}

type ApiRole = EditorRole & { id: string }

/**
 * The access admin API (RFC 0112 §9) for an app's own Access screen: the data `AccessEditor`
 * shows, and the writes its `onChange` payload turns into. The server enforces every guardrail;
 * a refusal throws an {@link AccessApiError} whose message is a sentence to show the user.
 */
export const accessApi = {
  catalog: () => call<AccessCatalog>('/access/catalog'),
  roles: async (): Promise<EditorRole[]> => (await call<{ roles: ApiRole[] }>('/access/roles')).roles,
  createRole: (name: string, description?: string) =>
    call<ApiRole>('/access/roles', { method: 'POST', body: { name, description } }),
  renameRole: (id: string, body: { name?: string; description?: string | null }) =>
    call<ApiRole>(`/access/roles/${id}`, { method: 'PATCH', body }),
  deleteRole: (id: string) => call<void>(`/access/roles/${id}`, { method: 'DELETE' }),
  putRoleStatements: (id: string, statements: EditorStatement[]) =>
    call<ApiRole>(`/access/roles/${id}/statements`, { method: 'PUT', body: { statements } }),
  roleMembers: (id: string) => call<AccessMembers>(`/access/roles/${id}/members`),
  putRoleMembers: (id: string, body: { accountIds: string[]; includes?: string[] }) =>
    call<AccessMembers>(`/access/roles/${id}/members`, { method: 'PUT', body }),
  accountStatements: (accountId: string) =>
    call<{ statements: EditorStatement[]; roles: string[] }>(`/access/accounts/${accountId}/statements`),
  putAccountStatements: (accountId: string, statements: EditorStatement[]) =>
    call<{ statements: EditorStatement[]; roles: string[] }>(`/access/accounts/${accountId}/statements`, {
      method: 'PUT',
      body: { statements },
    }),
  check: (query: { accountId: string; action: string; resource: string }) =>
    call<AccessExplanation>('/access/check', { method: 'POST', body: query }),
  people: (query: PeopleQuery = {}) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, value)
    const qs = params.toString()
    return call<PeoplePage>(`/access/people${qs ? `?${qs}` : ''}`)
  },
  person: (id: string) => call<PersonDetail>(`/access/people/${id}`),
  putPersonRoles: (id: string, roleKeys: string[]) =>
    call<PeoplePerson>(`/access/people/${id}/roles`, { method: 'PUT', body: { roleKeys } }),
  suspendPerson: (id: string) => call<PeoplePerson>(`/access/people/${id}/suspend`, { method: 'POST' }),
  restorePerson: (id: string) => call<PeoplePerson>(`/access/people/${id}/restore`, { method: 'POST' }),
  deletePerson: (id: string) => call<void>(`/access/people/${id}`, { method: 'DELETE' }),
  invite: (body: { email: string; firstName?: string; lastName?: string; name?: string; roleKey?: string }) =>
    call<PeoplePerson>('/access/invitations', { method: 'POST', body }),
  resendInvitation: (id: string) => call<PeoplePerson>(`/access/invitations/${id}/resend`, { method: 'POST' }),
  revokeInvitation: (id: string) => call<void>(`/access/invitations/${id}`, { method: 'DELETE' }),
  me: () =>
    call<{
      roles: string[]
      compiled: { allow: { action: string; resource: string }[]; deny: { action: string; resource: string }[] }
    }>('/access/me'),
}

export type { EditorAccountStatements }
