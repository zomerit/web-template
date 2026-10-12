import { Badge, Button, Callout, Flex, InputText, Select, Spinner, Table, Text } from '@internal/ui'
import { Add } from '@internal/ui/icons'
import { formatRelativeTime } from '@internal/lib'
import type { AccessCatalog, EditorRole } from '@internal/lib/access/types'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { InviteDialog } from './InviteDialog'
import { PersonAside } from './PersonAside'
import { STATUS_CHIP, STATUS_FILTER, errorMessage } from './status'
import type { PeopleCounts, PeoplePerson, PeopleTransport, PersonStatus } from './people-transport'

export type PeoplePanelProps = {
  transport: PeopleTransport
  /** Sign-in is by invitation only: **Invite people** takes the accent and the dialog says so. */
  inviteOnly: boolean
  /** Hides Invite and every write (an expert on Rehearsal, RFC 0124 §6.3). */
  readOnly?: boolean
  /** Where the Studio puts its server picker. */
  toolbarStart?: ReactNode
}

const SEARCH_DEBOUNCE_MS = 300

const summary = (counts: PeopleCounts) =>
  [
    `${counts.total} ${counts.total === 1 ? 'person' : 'people'}`,
    counts.invited + counts.expired > 0 ? `${counts.invited + counts.expired} invited` : null,
    counts.suspended > 0 ? `${counts.suspended} suspended` : null,
  ]
    .filter(Boolean)
    .join(' · ')

const when = (iso: string | null) => (iso ? formatRelativeTime(new Date(iso).getTime()) : '—')

/**
 * RFC 0124 §5.2 — the people of an app: search, role and status filters, the table, a person's
 * detail and the invite dialog. All data goes through `transport`, so the Studio (a server
 * reached through Sapilon) and an app's own admin screen share one component.
 */
export function PeoplePanel({ transport, inviteOnly, readOnly = false, toolbarStart }: PeoplePanelProps) {
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [people, setPeople] = useState<PeoplePerson[] | null>(null)
  const [counts, setCounts] = useState<PeopleCounts | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [roles, setRoles] = useState<EditorRole[]>([])
  const [catalog, setCatalog] = useState<AccessCatalog | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)
  const [reload, setReload] = useState(0)
  const latest = useRef(0)

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let live = true
    void Promise.all([transport.roles(), transport.catalog()]).then(
      ([r, c]) => {
        if (!live) return
        setRoles(r)
        setCatalog(c)
      },
      (e) => live && setError(errorMessage(e, 'Could not load the roles.'))
    )
    return () => {
      live = false
    }
  }, [transport])

  useEffect(() => {
    const ticket = ++latest.current
    transport
      .list({ q: q || undefined, role: role || undefined, status: (status || undefined) as PersonStatus | undefined })
      .then(
        (page) => {
          if (ticket !== latest.current) return
          setPeople(page.people)
          setCounts(page.counts)
          setNextCursor(page.nextCursor)
          setError(null)
        },
        (e) => {
          if (ticket !== latest.current) return
          setPeople((current) => current ?? [])
          setError(errorMessage(e, 'Could not load the people.'))
        }
      )
  }, [transport, q, role, status, reload])

  const loadMore = useCallback(async () => {
    if (!nextCursor) return
    setLoadingMore(true)
    try {
      const page = await transport.list({
        q: q || undefined,
        role: role || undefined,
        status: (status || undefined) as PersonStatus | undefined,
        cursor: nextCursor,
      })
      setPeople((current) => [...(current ?? []), ...page.people])
      setCounts(page.counts)
      setNextCursor(page.nextCursor)
    } catch (e) {
      setError(errorMessage(e, 'Could not load more people.'))
    } finally {
      setLoadingMore(false)
    }
  }, [transport, q, role, status, nextCursor])

  const roleName = (key: string) => roles.find((r) => r.key === key)?.name ?? key
  const filtered = q !== '' || role !== '' || status !== ''
  const roleItems = [
    { value: '', label: 'Any role' },
    ...roles.filter((r) => r.key !== 'user').map((r) => ({ value: r.key, label: r.name })),
  ]

  return (
    <Flex direction="column" gap="3">
      <Flex align="center" gap="2" wrap="wrap">
        {toolbarStart}
        <InputText
          aria-label="Search people"
          placeholder="Search name or email"
          clearable
          value={search}
          onValueChange={setSearch}
        />
        <Select aria-label="Role" items={roleItems} value={role} onValueChange={(v) => setRole(v ?? '')} />
        <Select aria-label="Status" items={STATUS_FILTER} value={status} onValueChange={(v) => setStatus(v ?? '')} />
        {!readOnly && (
          <Button
            startIcon={Add}
            variant={inviteOnly ? 'solid' : 'outline'}
            onClick={() => setInviting(true)}
          >
            Invite people
          </Button>
        )}
      </Flex>

      {counts && <Text color="muted">{summary(counts)}</Text>}
      {error && (
        <Callout.Root color="warning" size="1" role="alert">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      {people && people.length === 0 && !error ? (
        <Text color="muted">
          {filtered
            ? 'No one matches.'
            : inviteOnly
              ? 'No one is in the app yet. Invite the first person.'
              : 'No one has signed up yet.'}
        </Text>
      ) : (
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Name</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Roles</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Last signed in</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Joined</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {(people ?? []).map((p) => {
              const chip = STATUS_CHIP[p.status]
              return (
                <Table.Row key={p.id}>
                  <Table.RowHeaderCell>
                    <button
                      type="button"
                      className="text-left cursor-pointer hover:underline"
                      onClick={() => setOpenId(p.id)}
                    >
                      {p.name ?? p.email}
                    </button>
                    {p.name && <div className="text-xs text-muted-foreground">{p.email}</div>}
                  </Table.RowHeaderCell>
                  <Table.Cell>
                    <Flex gap="1" wrap="wrap">
                      {p.roles.map((key) => (
                        <Badge key={key}>{roleName(key)}</Badge>
                      ))}
                    </Flex>
                  </Table.Cell>
                  <Table.Cell>{chip && <Badge color={chip.color}>{chip.label}</Badge>}</Table.Cell>
                  <Table.Cell>{when(p.lastSignInAt)}</Table.Cell>
                  <Table.Cell>{when(p.joinedAt)}</Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table.Root>
      )}

      {(people === null || loadingMore) && <Spinner />}
      {nextCursor && !loadingMore && (
        <Flex>
          <Button variant="outline" onClick={loadMore}>
            Load more
          </Button>
        </Flex>
      )}

      <PersonAside
        personId={openId}
        onClose={() => setOpenId(null)}
        onChanged={() => setReload((n) => n + 1)}
        transport={transport}
        roles={roles}
        catalog={catalog}
        readOnly={readOnly}
      />
      {!readOnly && (
        <InviteDialog
          open={inviting}
          onOpenChange={setInviting}
          transport={transport}
          roles={roles.filter((r) => r.key !== 'user' || catalog?.defaultRole === 'user')}
          defaultRole={catalog?.defaultRole ?? 'user'}
          inviteOnly={inviteOnly}
          onInvited={() => setReload((n) => n + 1)}
        />
      )}
    </Flex>
  )
}
