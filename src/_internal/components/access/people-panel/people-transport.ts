import { accessApi } from '@internal/lib/access/access-api'
import type { AccessCatalog, AccessExplanation, EditorRole, EditorStatement } from '@internal/lib/access/types'

// RFC 0124 §8 — the shapes of the access plugin's people operations, and the seam `PeoplePanel`
// talks through. The Studio's transport goes through Zomerit's api to a server; an app that mounts
// the panel itself uses {@link accessPeopleTransport}.

export type PersonStatus = 'active' | 'invited' | 'expired' | 'suspended'

export type PeoplePerson = {
  id: string
  kind: 'account' | 'invitation'
  email: string
  name: string | null
  /** Role keys; `user` is implied and not listed. */
  roles: string[]
  status: PersonStatus
  joinedAt: string | null
  lastSignInAt: string | null
}

export type PeopleCounts = { total: number } & Record<PersonStatus, number>

export type PeopleQuery = { q?: string; role?: string; status?: PersonStatus; cursor?: string }
export type PeoplePage = { people: PeoplePerson[]; counts: PeopleCounts; nextCursor: string | null }

export type PersonHistoryEntry = {
  id: string
  at: string
  actorType: 'account' | 'studio'
  actor: string
  action: string
  detail: Record<string, unknown> | null
}

export type InvitePersonBody = {
  email: string
  firstName?: string
  lastName?: string
  name?: string
  roleKey?: string
}

export type PersonDetail = { person: PeoplePerson; statements: EditorStatement[]; history: PersonHistoryEntry[] }

export type PeopleTransport = {
  list(query: PeopleQuery): Promise<PeoplePage>
  get(id: string): Promise<PersonDetail>
  /** The roles a person can hold: declared ones, then the app's own. */
  roles(): Promise<EditorRole[]>
  catalog(): Promise<AccessCatalog>
  setRoles(id: string, roleKeys: string[]): Promise<PeoplePerson>
  setExceptions(id: string, statements: EditorStatement[]): Promise<void>
  suspend(id: string): Promise<PeoplePerson>
  restore(id: string): Promise<PeoplePerson>
  /** Removes the account, its roles and sign-in; refused while the app's own records point at it. */
  deletePerson(id: string): Promise<void>
  /** `name` is the two names as one, for a server that reads only that (RFC 0156). */
  invite(body: InvitePersonBody): Promise<PeoplePerson>
  resendInvitation(id: string): Promise<PeoplePerson>
  revokeInvitation(id: string): Promise<void>
  check(id: string, query: { action: string; resource: string }): Promise<AccessExplanation>
}

/** The transport for an app that mounts the panel on its own admin screen, over its own `/access` api. */
export const accessPeopleTransport = (api: typeof accessApi = accessApi): PeopleTransport => ({
  list: (query) => api.people(query),
  get: (id) => api.person(id),
  roles: () => api.roles(),
  catalog: () => api.catalog(),
  setRoles: (id, roleKeys) => api.putPersonRoles(id, roleKeys),
  setExceptions: async (id, statements) => {
    await api.putAccountStatements(id, statements)
  },
  suspend: (id) => api.suspendPerson(id),
  restore: (id) => api.restorePerson(id),
  deletePerson: (id) => api.deletePerson(id),
  invite: (body) => api.invite(body),
  resendInvitation: (id) => api.resendInvitation(id),
  revokeInvitation: (id) => api.revokeInvitation(id),
  check: (id, query) => api.check({ accountId: id, ...query }),
})
