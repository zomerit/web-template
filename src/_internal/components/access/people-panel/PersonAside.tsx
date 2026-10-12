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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Flex,
  Heading,
  Spinner,
  Text,
} from '@internal/ui'
import type { AccessCatalog, EditorRole } from '@internal/lib/access/types'
import { formatRelativeTime, toast } from '@internal/lib'
import { useEffect, useState } from 'react'
import { CheckAccessPanel } from '../access-editor/CheckAccessPanel'
import { PeopleView } from '../access-editor/PeopleView'
import { STATUS_CHIP, errorMessage } from './status'
import type { PeoplePerson, PeopleTransport, PersonDetail } from './people-transport'

type Props = {
  personId: string | null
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

/** RFC 0124 §5.3 — one person: roles (immediate, with undo), exceptions, access check, history, actions. */
export function PersonAside({ personId, onClose, onChanged, transport, roles, catalog, readOnly }: Props) {
  const [detail, setDetail] = useState<PersonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  // The roles before the last change, so Undo can put them back (the toast has no action slot).
  const [undoRoles, setUndoRoles] = useState<{ id: string; roles: string[] } | null>(null)

  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!personId) return
    let live = true
    transport.get(personId).then(
      (next) => {
        if (!live) return
        setDetail(next)
        setError(null)
      },
      (e) => live && setError(errorMessage(e, 'Could not load this person.'))
    )
    return () => {
      live = false
    }
  }, [personId, transport, refresh])

  // A detail left over from the person opened before is not this one's.
  const shown = detail && detail.person.id === personId ? detail : null
  const person = shown?.person
  const disabled = readOnly || busy || !person

  const write = async (run: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await run()
      setRefresh((n) => n + 1)
      onChanged()
      return true
    } catch (e) {
      setError(errorMessage(e, 'That did not work.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const changeRoles = async (next: string[]) => {
    if (!person) return
    const before = person.roles
    const ok = await write(() => transport.setRoles(person.id, next))
    if (ok) {
      toast({
        type: 'info',
        title: 'Roles updated',
        message: `${nameOf(person)} now has ${next.length ? next.join(', ') : 'no extra roles'}.`,
      })
      setUndoRoles({ id: person.id, roles: before })
    }
  }

  const toggle = (key: string, on: boolean) => {
    if (!person) return
    void changeRoles(on ? [...new Set([...person.roles, key])] : person.roles.filter((r) => r !== key))
  }

  const chip = person ? STATUS_CHIP[person.status] : null
  const invited = person?.kind === 'invitation'
  const grantable = roles.filter((r) => r.key !== 'user')

  return (
    <>
      <Dialog open={personId !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{person ? nameOf(person) : 'Person'}</DialogTitle>
            <DialogDescription>
              {person?.name ? person.email : null}
              {chip && <Badge color={chip.color}>{chip.label}</Badge>}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <Callout.Root color="warning" size="1" role="alert">
              <Callout.Text>{error}</Callout.Text>
            </Callout.Root>
          )}
          {!shown && !error && <Spinner />}
          {person && shown && (
            <Flex direction="column" gap="4">
              <Flex direction="column" gap="2">
                <Heading as="h3" role="subheading">
                  Roles
                </Heading>
                {grantable.map((r) => (
                  <Checkbox
                    key={r.key}
                    label={r.source === 'app' ? `${r.name} — made in the app` : r.name}
                    checked={person.roles.includes(r.key)}
                    disabled={disabled}
                    onCheckedChange={(on) => toggle(r.key, on === true)}
                  />
                ))}
                <Text role="caption" color="muted">
                  Everyone is also a User.
                </Text>
                {undoRoles?.id === person.id && !readOnly && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const previous = undoRoles.roles
                      setUndoRoles(null)
                      void write(() => transport.setRoles(person.id, previous))
                    }}
                  >
                    Undo
                  </Button>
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
                  History
                </Heading>
                {shown.history.length === 0 && (
                  <Text role="caption" color="muted">
                    Nothing yet.
                  </Text>
                )}
                {shown.history.map((h) => (
                  <Text key={h.id} role="caption">
                    {h.actor}
                    {h.actorType === 'studio' && !/in Sapilon/.test(h.actor) ? ' (in Sapilon)' : ''} · {h.action} ·{' '}
                    {formatRelativeTime(new Date(h.at).getTime())}
                  </Text>
                ))}
              </Flex>

              {!readOnly && (
                <Flex gap="2" wrap="wrap">
                  {invited && (
                    <>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          setConfirm({
                            title: 'Send invitation again?',
                            body: `${person.email} gets the email again, and their seven days start over.`,
                            label: 'Send again',
                            run: () => transport.resendInvitation(person.id),
                          })
                        }
                      >
                        Send invitation again
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={busy}
                        onClick={() =>
                          setConfirm({
                            title: 'Revoke invitation?',
                            body: `${person.email} won’t be able to join with it. You can invite them again later.`,
                            label: 'Revoke',
                            run: async () => {
                              await transport.revokeInvitation(person.id)
                              onClose()
                            },
                          })
                        }
                      >
                        Revoke invitation
                      </Button>
                    </>
                  )}
                  {!invited && person.status !== 'suspended' && (
                    <Button
                      variant="destructive"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: `Suspend ${nameOf(person)}?`,
                          body: 'They can’t sign in any more and lose access within 30 seconds. Their roles and everything they did are kept.',
                          label: 'Suspend',
                          run: () => transport.suspend(person.id),
                        })
                      }
                    >
                      Suspend
                    </Button>
                  )}
                  {!invited && person.status === 'suspended' && (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: `Restore ${nameOf(person)}?`,
                          body: 'They can sign in again with the roles they had.',
                          label: 'Restore',
                          run: () => transport.restore(person.id),
                        })
                      }
                    >
                      Restore
                    </Button>
                  )}
                </Flex>
              )}
            </Flex>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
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
    </>
  )
}
