import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Callout,
  Checkbox,
  DescriptionList,
  Flex,
  Heading,
  Spinner,
  Text,
} from '@internal/ui'
import type { AccessCatalog, EditorRole } from '@internal/lib/access/types'
import { formatRelativeTime, toast, kitMessages } from '@internal/lib'
import { useEffect, useState } from 'react'
import { useLayout } from '../../layout/LayoutContext'
import { CheckAccessPanel } from '../access-editor/CheckAccessPanel'
import { PeopleView } from '../access-editor/PeopleView'
import { errorMessage, formatJoined, statusChip } from './status'
import type { PeoplePerson, PeopleTransport, PersonDetail } from './people-transport'

type Props = {
  personId: string
  onClose(): void
  /** Called after any write, so the list refreshes. */
  onChanged(): void
  transport: PeopleTransport
  roles: EditorRole[]
  catalog: AccessCatalog | null
  readOnly: boolean
}

type Confirm = { title: string; body: string; label: string; run(): Promise<unknown> }

const nameOf = (p: PeoplePerson) => p.name ?? p.email

/**
 * RFC 0124 §5.3 — one person, in the Aside: details, roles (immediate, with undo), exceptions,
 * access check, history, and suspend / delete. Every prop is stable between renders, so
 * `useAsideContent` keeps the same panel while the list around it reloads.
 */
export function PersonAside({ personId, onClose, onChanged, transport, roles, catalog, readOnly }: Props) {
  const { setAsideTitle } = useLayout()
  const [detail, setDetail] = useState<PersonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  // The roles before the last change, so Undo can put them back (the toast has no action slot).
  const [undoRoles, setUndoRoles] = useState<{ id: string; roles: string[] } | null>(null)

  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let live = true
    transport.get(personId).then(
      (next) => {
        if (!live) return
        setDetail(next)
        setError(null)
      },
      (e) => live && setError(errorMessage(e, kitMessages().people.loadPersonFailed))
    )
    return () => {
      live = false
    }
  }, [personId, transport, refresh])

  // A detail left over from the person opened before is not this one's.
  const shown = detail && detail.person.id === personId ? detail : null
  const person = shown?.person
  const disabled = readOnly || busy || !person

  const title = person ? nameOf(person) : kitMessages().people.person
  useEffect(() => {
    setAsideTitle(title)
  }, [title, setAsideTitle])
  useEffect(() => () => setAsideTitle(null), [setAsideTitle])

  const write = async (run: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await run()
      setRefresh((n) => n + 1)
      onChanged()
      return true
    } catch (e) {
      setError(errorMessage(e, kitMessages().people.writeFailed))
      return false
    } finally {
      setBusy(false)
    }
  }

  const roleName = (key: string) => roles.find((r) => r.key === key)?.name ?? key

  const changeRoles = async (next: string[]) => {
    if (!person) return
    const before = person.roles
    const ok = await write(() => transport.setRoles(person.id, next))
    if (ok) {
      toast({
        type: 'info',
        title: kitMessages().people.rolesUpdated,
        message: kitMessages().people.nowHasRoles(nameOf(person), next.map(roleName)),
      })
      setUndoRoles({ id: person.id, roles: before })
    }
  }

  const toggle = (key: string, on: boolean) => {
    if (!person) return
    void changeRoles(on ? [...new Set([...person.roles, key])] : person.roles.filter((r) => r !== key))
  }

  const chip = person ? statusChip(person.status) : null
  const invited = person?.kind === 'invitation'
  const grantable = roles.filter((r) => r.key !== 'user')

  return (
    <Flex direction="column" gap="4" data-component="PersonAside">
      {error && (
        <Callout.Root color="warning" size="1" role="alert">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}
      {!shown && !error && <Spinner />}
      {person && shown && (
        <>
          <DescriptionList
            columns={2}
            items={[
              { label: kitMessages().people.email, value: person.email, canCopy: true },
              {
                label: kitMessages().people.status,
                value: chip ? <Badge color={chip.color}>{chip.label}</Badge> : kitMessages().people.active,
              },
              {
                label: invited ? kitMessages().people.invited : kitMessages().people.joined,
                value: formatJoined(person.joinedAt),
              },
              {
                label: kitMessages().people.lastSignedIn,
                value: person.lastSignInAt ? formatRelativeTime(new Date(person.lastSignInAt).getTime()) : '—',
              },
            ]}
          />

          <Flex direction="column" gap="2">
            <Heading as="h3" role="subheading">
              {kitMessages().people.roles}
            </Heading>
            {grantable.map((r) => (
              <Checkbox
                key={r.key}
                label={r.source === 'app' ? kitMessages().people.madeInApp(r.name) : r.name}
                checked={person.roles.includes(r.key)}
                disabled={disabled}
                onCheckedChange={(on) => toggle(r.key, on === true)}
              />
            ))}
            <Text role="caption" color="muted">
              {kitMessages().people.everyoneIsUser}
            </Text>
            {undoRoles?.id === person.id && !readOnly && (
              <Flex>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const previous = undoRoles.roles
                    setUndoRoles(null)
                    void write(() => transport.setRoles(person.id, previous))
                  }}
                >
                  {kitMessages().people.undo}
                </Button>
              </Flex>
            )}
          </Flex>

          {!invited && catalog && (
            <PeopleView
              catalog={catalog}
              people={[{ accountId: person.id, label: nameOf(person), statements: shown.statements }]}
              disabled={disabled}
              onChange={(next) => void write(() => transport.setExceptions(person.id, next[0].statements))}
            />
          )}

          {!invited && catalog && (
            <CheckAccessPanel
              catalog={catalog}
              people={[{ accountId: person.id, label: nameOf(person), statements: [] }]}
              check={(query) => transport.check(person.id, query)}
            />
          )}

          <Flex direction="column" gap="2">
            <Heading as="h3" role="subheading">
              {kitMessages().people.history}
            </Heading>
            {shown.history.length === 0 && (
              <Text role="caption" color="muted">
                {kitMessages().people.nothingYet}
              </Text>
            )}
            {shown.history.map((h) => (
              <Text key={h.id} role="caption">
                {h.actor}
                {h.actorType === 'studio' && !/in Zomerit/.test(h.actor) ? kitMessages().people.inSapilon : ''} ·{' '}
                {h.action} · {formatRelativeTime(new Date(h.at).getTime())}
              </Text>
            ))}
          </Flex>

          {!readOnly && (
            <Flex direction="column" gap="2">
              <Heading as="h3" role="subheading">
                {invited ? kitMessages().people.invitation : kitMessages().people.account}
              </Heading>
              <Flex gap="2" wrap="wrap">
                {invited && (
                  <>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: kitMessages().people.resendTitle,
                          body: kitMessages().people.resendBody(person.email),
                          label: kitMessages().people.resendLabel,
                          run: () => transport.resendInvitation(person.id),
                        })
                      }
                    >
                      {kitMessages().people.resendButton}
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: kitMessages().people.revokeTitle,
                          body: kitMessages().people.revokeBody(person.email),
                          label: kitMessages().people.revokeLabel,
                          run: async () => {
                            await transport.revokeInvitation(person.id)
                            onClose()
                          },
                        })
                      }
                    >
                      {kitMessages().people.revokeButton}
                    </Button>
                  </>
                )}
                {!invited && person.status !== 'suspended' && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      setConfirm({
                        title: kitMessages().people.suspendTitle(nameOf(person)),
                        body: kitMessages().people.suspendBody,
                        label: kitMessages().people.suspend,
                        run: () => transport.suspend(person.id),
                      })
                    }
                  >
                    {kitMessages().people.suspend}
                  </Button>
                )}
                {!invited && person.status === 'suspended' && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      setConfirm({
                        title: kitMessages().people.restoreTitle(nameOf(person)),
                        body: kitMessages().people.restoreBody,
                        label: kitMessages().people.restore,
                        run: () => transport.restore(person.id),
                      })
                    }
                  >
                    {kitMessages().people.restore}
                  </Button>
                )}
                {!invited && (
                  <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={() =>
                      setConfirm({
                        title: kitMessages().people.deleteTitle(nameOf(person)),
                        body: kitMessages().people.deleteBody(person.email),
                        label: kitMessages().people.delete,
                        run: async () => {
                          await transport.deletePerson(person.id)
                          toast({
                            type: 'info',
                            title: kitMessages().people.deleted,
                            message: kitMessages().people.deletedMessage(nameOf(person)),
                          })
                          onClose()
                        },
                      })
                    }
                  >
                    {kitMessages().people.delete}
                  </Button>
                )}
              </Flex>
            </Flex>
          )}
        </>
      )}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{kitMessages().common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const action = confirm
                setConfirm(null)
                if (action) void write(action.run)
              }}
            >
              {confirm?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Flex>
  )
}
