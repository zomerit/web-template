import { useState, type FormEvent } from 'react'
import { Badge } from '@internal/ui/Badge'
import { Button } from '@internal/ui/Button'
import { Callout } from '@internal/ui/Callout'
import { Card } from '@internal/ui/Card'
import { AccountCircle, Search, Warning } from '@internal/ui/icons'
import { Icon } from '@internal/ui/Icon'
import { InputText } from '@internal/ui/input-text/InputText'
import { Select } from '@internal/ui/select/Select'
import { Flex } from '@internal/ui/layout/Flex'
import { Heading } from '@internal/ui/typography/Heading'
import { Text } from '@internal/ui/typography/Text'
import { requestSignIn } from './request-sign-in'
import { isEmail, suggestTestEmail } from './resolve-dev-sign-in'
import type { DevAccount, DevRoleChoice, DevSignInApi } from './types'

/** A filter box appears once the list is longer than this. */
const FILTER_FROM = 8

type Props = {
  api: DevSignInApi
  /** `VITE_DEV_EMAIL` — listed first as "You". */
  defaultEmail?: string
  /** Who this tab or frame last signed in as. */
  lastUsed?: string
  /** `null` while loading is not a state here: the caller loads before showing the page. */
  accounts?: DevAccount[]
  /** The roles a new test user can be created into (RFC 0112) — none when the app has no access model. */
  roleChoices?: DevRoleChoice[]
  /** Why the list couldn't be loaded, when it couldn't. */
  accountsError?: string
  /** A sign-in that failed before the page came up (a `?dev-as` the api refused). */
  initialError?: string
  onSignedIn: () => void
}

const s = {
  page: 'min-h-full w-full bg-background text-foreground flex justify-center px-4 py-10',
  column: 'w-full max-w-md',
  row: 'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 pointer-coarse:min-h-11',
  rowText: 'min-w-0 flex-1 flex flex-col',
  avatar: 'text-muted-foreground shrink-0',
  list: 'flex flex-col -mx-3',
  field: 'flex flex-col gap-1 flex-1 min-w-0',
}

function displayName(account: DevAccount): string {
  const name = [account.firstName, account.lastName].filter(Boolean).join(' ').trim()
  return name || account.email
}

/**
 * The Build Server's stand-in for the sign-in screen (RFC 0101 §6.1): pick yourself or a test user,
 * or make a new one. It picks an account — nothing on it asks for a secret.
 */
export function DevSignInPage({
  api,
  defaultEmail,
  lastUsed,
  accounts,
  roleChoices = [],
  accountsError,
  initialError,
  onSignedIn,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | undefined>(initialError)
  const [filter, setFilter] = useState('')

  const others = (accounts ?? []).filter((a) => a.email.toLowerCase() !== defaultEmail?.toLowerCase())
  const taken = [...(accounts ?? []).map((a) => a.email), ...(defaultEmail ? [defaultEmail] : [])]
  const [email, setEmail] = useState(() => suggestTestEmail(taken))
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [roleKey, setRoleKey] = useState<string | undefined>()

  const needle = filter.trim().toLowerCase()
  const shown = needle ? others.filter((a) => `${displayName(a)} ${a.email}`.toLowerCase().includes(needle)) : others

  async function signIn(target: string, extra?: { firstName?: string; lastName?: string; roleKey?: string }) {
    setBusy(target)
    setError(undefined)
    const outcome = await requestSignIn(api, { email: target, ...extra })
    if (outcome.kind === 'ok') {
      onSignedIn()
      return
    }
    setBusy(null)
    setError(`Couldn't sign in as ${target} — ${outcome.message}`)
  }

  function submitNew(e: FormEvent) {
    e.preventDefault()
    const target = email.trim()
    if (!isEmail(target)) {
      setError('Enter an email address for the new test user.')
      return
    }
    void signIn(target, {
      firstName: firstName.trim() || undefined,
      lastName: lastName.trim() || undefined,
      roleKey,
    })
  }

  return (
    <main className={s.page} data-component="dev-sign-in">
      <Flex direction="column" gap="5" className={s.column}>
        <Flex direction="column" gap="1">
          <Heading as="h1" role="title">
            Sign in to the Build Server preview
          </Heading>
          <Text as="p" color="muted">
            Choose a test user. This screen replaces the real sign-in until the app is published.
          </Text>
        </Flex>

        {error && (
          <Callout.Root role="alert" color="destructive">
            <Callout.Icon icon={Warning} />
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        )}

        {defaultEmail && (
          <Card>
            <Flex direction="column" gap="3">
              <Flex align="center" gap="2">
                <Text weight="semibold">You</Text>
                {lastUsed?.toLowerCase() === defaultEmail.toLowerCase() && <Badge>Last used</Badge>}
              </Flex>
              <Text color="muted" truncate>
                {defaultEmail}
              </Text>
              <Button disabled={busy !== null} onClick={() => void signIn(defaultEmail)}>
                {busy === defaultEmail ? 'Signing in…' : 'Continue as you'}
              </Button>
            </Flex>
          </Card>
        )}

        <Card>
          <Flex direction="column" gap="3">
            <Text weight="semibold">Test users</Text>
            {others.length > FILTER_FROM && (
              <InputText
                icon={Search}
                placeholder="Filter test users"
                aria-label="Filter test users"
                value={filter}
                onValueChange={setFilter}
                clearable
              />
            )}
            {accountsError ? (
              <Text color="muted">Couldn't load test users ({accountsError}). You can still add one below.</Text>
            ) : others.length === 0 ? (
              <Text color="muted">No test users yet. Add one below.</Text>
            ) : shown.length === 0 ? (
              <Text color="muted">No test user matches “{filter.trim()}”.</Text>
            ) : (
              <div className={s.list}>
                {shown.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    className={s.row}
                    disabled={busy !== null}
                    onClick={() => void signIn(account.email)}
                  >
                    <Icon icon={AccountCircle} size="md" className={s.avatar} />
                    <span className={s.rowText}>
                      <Text weight="medium" truncate>
                        {displayName(account)}
                      </Text>
                      {displayName(account) !== account.email && (
                        <Text role="caption" color="muted" truncate>
                          {account.email}
                        </Text>
                      )}
                      {account.roles && account.roles.length > 0 && (
                        <Text role="caption" color="muted" truncate>
                          {account.roles.join(', ')}
                        </Text>
                      )}
                    </span>
                    {busy === account.email ? (
                      <Text role="caption" color="muted">
                        Signing in…
                      </Text>
                    ) : (
                      lastUsed?.toLowerCase() === account.email.toLowerCase() && <Badge>Last used</Badge>
                    )}
                  </button>
                ))}
              </div>
            )}
          </Flex>
        </Card>

        <Card>
          <form onSubmit={submitNew} noValidate>
            <Flex direction="column" gap="3">
              <Text weight="semibold">New test user</Text>
              <label className={s.field}>
                <Text role="label">Email</Text>
                <InputText type="email" autoComplete="off" value={email} onValueChange={setEmail} />
              </label>
              <Flex gap="3">
                <label className={s.field}>
                  <Text role="label">First name</Text>
                  <InputText autoComplete="off" value={firstName} onValueChange={setFirstName} />
                </label>
                <label className={s.field}>
                  <Text role="label">Last name</Text>
                  <InputText autoComplete="off" value={lastName} onValueChange={setLastName} />
                </label>
              </Flex>
              {roleChoices.length > 0 && (
                <label className={s.field}>
                  <Text role="label">Role</Text>
                  <Select
                    aria-label="Role"
                    placeholder="Default role"
                    items={roleChoices.map((choice) => ({ value: choice.key, label: choice.name }))}
                    value={roleKey}
                    clearable
                    onValueChange={setRoleKey}
                  />
                </label>
              )}
              <Button type="submit" variant="outline" disabled={busy !== null}>
                {busy === email.trim() ? 'Signing in…' : 'Create and sign in'}
              </Button>
            </Flex>
          </form>
        </Card>
      </Flex>
    </main>
  )
}
