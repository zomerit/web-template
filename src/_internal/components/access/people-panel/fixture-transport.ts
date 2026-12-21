import { catalogFixture, role } from '../access-editor/fixtures'
import type { EditorStatement } from '@internal/lib/access/types'
import { AccessApiError } from '@internal/lib/access/access-api'
import type { PeopleCounts, PeoplePerson, PeopleTransport, PersonStatus } from './people-transport'

const person = (n: number, patch: Partial<PeoplePerson> = {}): PeoplePerson => ({
  id: `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`,
  kind: 'account',
  email: `person${n}@example.test`,
  name: `Person ${n}`,
  roles: [],
  status: 'active',
  joinedAt: new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString(),
  lastSignInAt: null,
  ...patch,
})

/** A small in-memory app for the kit page and the panel's tests: newest first, paged by `pageSize`. */
export function fixtureTransport(options: { pageSize?: number; people?: PeoplePerson[] } = {}): PeopleTransport {
  const pageSize = options.pageSize ?? 50
  let people = options.people ?? [
    person(1, {
      name: 'Sam Rivera',
      email: 'sam@example.test',
      roles: ['admin'],
      lastSignInAt: new Date().toISOString(),
    }),
    person(2, { name: 'Alex Chen', email: 'alex@example.test', roles: ['finance'] }),
    person(3, { name: null, email: 'new@example.test', kind: 'invitation', status: 'invited', roles: ['finance'] }),
    person(4, { name: 'Robin Ito', email: 'robin@example.test', status: 'suspended' }),
  ]
  const exceptions = new Map<string, EditorStatement[]>()
  const history = new Map<string, { action: string; actor: string }[]>()
  const roles = [role('admin'), role('user'), role('finance', { name: 'Finance', source: 'app' })]
  const byNewest = () => [...people].sort((a, b) => (b.joinedAt ?? '').localeCompare(a.joinedAt ?? ''))
  const find = (id: string) => {
    const found = people.find((p) => p.id === id)
    if (!found) throw new AccessApiError('No such person.', 404)
    return found
  }
  const replace = (id: string, patch: Partial<PeoplePerson>) => {
    const next = { ...find(id), ...patch }
    people = people.map((p) => (p.id === id ? next : p))
    return next
  }
  const log = (id: string, action: string) =>
    history.set(id, [{ action, actor: 'Farhad (in Zomerit)' }, ...(history.get(id) ?? [])])
  const counts = (): PeopleCounts => {
    const result: PeopleCounts = { total: people.length, active: 0, invited: 0, expired: 0, suspended: 0 }
    for (const p of people) result[p.status as PersonStatus] += 1
    return result
  }

  return {
    async list({ q, role: roleKey, status, cursor }) {
      const needle = q?.toLowerCase()
      const matching = byNewest().filter(
        (p) =>
          (!needle || p.email.toLowerCase().includes(needle) || (p.name ?? '').toLowerCase().includes(needle)) &&
          (!roleKey || p.roles.includes(roleKey)) &&
          (!status || p.status === status)
      )
      const start = cursor ? Number(cursor) : 0
      const page = matching.slice(start, start + pageSize)
      return {
        people: page,
        counts: counts(),
        nextCursor: start + pageSize < matching.length ? String(start + pageSize) : null,
      }
    },
    async get(id) {
      const found = find(id)
      return {
        person: found,
        statements: exceptions.get(id) ?? [],
        history: (history.get(id) ?? []).map((h, i) => ({
          id: `h${i}`,
          at: new Date().toISOString(),
          actorType: 'studio' as const,
          actor: h.actor,
          action: h.action,
          detail: null,
        })),
      }
    },
    roles: async () => roles,
    catalog: async () => catalogFixture,
    async setRoles(id, roleKeys) {
      log(id, 'roles')
      return replace(id, { roles: roleKeys.filter((key) => key !== 'user') })
    },
    async setExceptions(id, statements) {
      exceptions.set(id, statements)
    },
    async suspend(id) {
      log(id, 'suspend')
      return replace(id, { status: 'suspended' })
    },
    async restore(id) {
      log(id, 'restore')
      return replace(id, { status: 'active' })
    },
    async deletePerson(id) {
      find(id)
      people = people.filter((p) => p.id !== id)
    },
    async invite({ email, name, roleKey }) {
      if (people.some((p) => p.email.toLowerCase() === email.toLowerCase())) {
        throw new AccessApiError('They are already in the app — change their roles instead.', 409)
      }
      const created = person(people.length + 1, {
        kind: 'invitation',
        status: 'invited',
        email,
        name: name ?? null,
        roles: roleKey ? [roleKey] : [],
        joinedAt: new Date().toISOString(),
      })
      people = [...people, created]
      return created
    },
    async resendInvitation(id) {
      return replace(id, { status: 'invited' })
    },
    async revokeInvitation(id) {
      people = people.filter((p) => p.id !== id)
    },
    async check() {
      return { decision: true, by: { effect: 'allow', action: '*', resource: '*', via: 'admin' } }
    },
  }
}
