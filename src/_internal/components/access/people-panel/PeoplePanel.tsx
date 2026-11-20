import { Badge, Button, Callout, Flex, InputText, Select, Spinner, Table, Text } from '@internal/ui'
import { Add } from '@internal/ui/icons'
import { cn, formatRelativeTime, kitMessages } from '@internal/lib'
import type { AccessCatalog, EditorRole } from '@internal/lib/access/types'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useAsideContent, useAsideDefaultSize } from '../../layout/LayoutContext'
import { InviteDialog } from './InviteDialog'
import { PersonAside } from './PersonAside'
import { errorMessage, formatJoined, statusChip, statusFilter } from './status'
import type { PeopleCounts, PeoplePerson, PeopleTransport, PersonStatus } from './people-transport'

export type PeoplePanelProps = {
  transport: PeopleTransport
  /** Sign-in is by invitation only: **Invite people** takes the accent and the dialog says so. */
  inviteOnly: boolean
  /** Hides Invite and every write (an expert on Rehearsal, RFC 0124 §6.3). */
  readOnly?: boolean
  /** Where the Studio puts its server picker. */
  toolbarStart?: ReactNode
  /**
   * The invite dialog, opened from outside — a page that puts **Invite people** in its own header
   * passes both, and the panel then draws no button of its own.
   */
  inviteOpen?: boolean
  onInviteOpenChange?: (open: boolean) => void
}

const SEARCH_DEBOUNCE_MS = 300

const summary = (counts: PeopleCounts) =>
  [
    kitMessages().people.countPeople(counts.total),
    counts.invited + counts.expired > 0 ? kitMessages().people.countInvited(counts.invited + counts.expired) : null,
    counts.suspended > 0 ? kitMessages().people.countSuspended(counts.suspended) : null,
  ]
    .filter(Boolean)
    .join(' · ')

const when = (iso: string | null) => (iso ? formatRelativeTime(new Date(iso).getTime()) : '—')

const s = {
  // The DataTable's selected-row look, on the plain Table: the open person is the tinted row.
  row: (selected: boolean) =>
    cn(
      'cursor-pointer outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
      selected && 'bg-primary-subtle hover:bg-primary-subtle'
    ),
  email: 'text-xs text-muted-foreground',
}

/**
 * RFC 0124 §5.2 — the people of an app: search, role and status filters, the table, a person's
 * detail in the Aside and the invite dialog. All data goes through `transport`, so the Studio (a
 * server reached through Sapilon) and an app's own admin screen share one component.
 */
export function PeoplePanel({
  transport,
  inviteOnly,
  readOnly = false,
  toolbarStart,
  inviteOpen,
  onInviteOpenChange,
}: PeoplePanelProps) {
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
  const [ownInviting, setOwnInviting] = useState(false)
  const inviteFromOutside = onInviteOpenChange !== undefined
  const inviting = inviteFromOutside ? (inviteOpen ?? false) : ownInviting
  const setInviting = onInviteOpenChange ?? setOwnInviting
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
      (e) => live && setError(errorMessage(e, kitMessages().people.loadRolesFailed))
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
          setError(errorMessage(e, kitMessages().people.loadPeopleFailed))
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
      setError(errorMessage(e, kitMessages().people.loadMoreFailed))
    } finally {
      setLoadingMore(false)
    }
  }, [transport, q, role, status, nextCursor])

  // The exceptions editor and the access check need more than the narrow default.
  useAsideDefaultSize('md')
  // Stable, so the Aside keeps the same panel while the list reloads (`useAsideContent` compares props).
  const closePerson = useCallback(() => setOpenId(null), [])
  const personChanged = useCallback(() => setReload((n) => n + 1), [])
  useAsideContent(
    openId ? (
      <PersonAside
        personId={openId}
        onClose={closePerson}
        onChanged={personChanged}
        transport={transport}
        roles={roles}
        catalog={catalog}
        readOnly={readOnly}
      />
    ) : null,
    closePerson
  )

  const select = (id: string) => setOpenId((current) => (current === id ? null : id))
  const selectByKey = (id: string) => (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    select(id)
  }

  const roleName = (key: string) => roles.find((r) => r.key === key)?.name ?? key
  const filtered = q !== '' || role !== '' || status !== ''
  const roleItems = roles.filter((r) => r.key !== 'user').map((r) => ({ value: r.key, label: r.name }))

  return (
    <Flex direction="column" gap="3">
      <Flex align="center" gap="2" wrap="wrap">
        {toolbarStart}
        <InputText
          aria-label={kitMessages().people.searchPeople}
          placeholder={kitMessages().people.searchPlaceholder}
          clearable
          value={search}
          onValueChange={setSearch}
        />
        <Select
          aria-label={kitMessages().people.role}
          placeholder={kitMessages().people.anyRole}
          items={roleItems}
          value={role || undefined}
          onValueChange={(v) => setRole(v ?? '')}
          clearable
          tintWhenSelected
        />
        <Select
          aria-label={kitMessages().people.status}
          placeholder={kitMessages().people.anyStatus}
          items={statusFilter()}
          value={status || undefined}
          onValueChange={(v) => setStatus(v ?? '')}
          clearable
          tintWhenSelected
        />
        {!readOnly && !inviteFromOutside && (
          <Button startIcon={Add} variant={inviteOnly ? 'solid' : 'outline'} onClick={() => setInviting(true)}>
            {kitMessages().people.invitePeople}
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
            ? kitMessages().people.noMatch
            : inviteOnly
              ? kitMessages().people.noOneInviteOnly
              : kitMessages().people.noOneYet}
        </Text>
      ) : (
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>{kitMessages().people.name}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{kitMessages().people.roles}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{kitMessages().people.status}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{kitMessages().people.lastSignedIn}</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>{kitMessages().people.joined}</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {(people ?? []).map((p) => {
              const chip = statusChip(p.status)
              return (
                <Table.Row
                  key={p.id}
                  className={s.row(p.id === openId)}
                  tabIndex={0}
                  aria-selected={p.id === openId}
                  aria-label={p.name ?? p.email}
                  onClick={() => select(p.id)}
                  onKeyDown={selectByKey(p.id)}
                >
                  <Table.RowHeaderCell>
                    {p.name ?? p.email}
                    {p.name && <div className={s.email}>{p.email}</div>}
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
                  <Table.Cell>{formatJoined(p.joinedAt)}</Table.Cell>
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
            {kitMessages().people.loadMore}
          </Button>
        </Flex>
      )}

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
