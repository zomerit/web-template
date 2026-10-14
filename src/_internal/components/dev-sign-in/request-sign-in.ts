import { apiFailureDetail } from '@internal/lib/api-error'
import { setDevUser, setServices, setToken } from '@internal/lib/session-token'
import type { DevAccount, DevRoleChoice, DevSignInApi, DevSignInBody } from './types'

type Failure = { kind: 'failed'; unreachable: boolean; message: string }

export type SignInOutcome = { kind: 'ok' } | Failure

export type AccountsOutcome = { kind: 'ok'; accounts: DevAccount[]; roleChoices: DevRoleChoice[] } | Failure

// A proxy answering for an api that isn't up is the same as no answer at all.
const GATEWAY_STATUSES = new Set([502, 503, 504])

function statusOf(error: unknown): number | undefined {
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined
  return typeof status === 'number' ? status : undefined
}

/** No api answered: the call threw, came back empty-handed, or a proxy stood in for it. */
function unreachable(error: unknown, response: Response | undefined): boolean {
  const status = response?.status ?? statusOf(error)
  if (status !== undefined) return GATEWAY_STATUSES.has(status)
  return true
}

/** Signs in as `body.email` and stores the session for this tab or frame. */
export async function requestSignIn(api: DevSignInApi, body: DevSignInBody): Promise<SignInOutcome> {
  try {
    const { data, error, response } = await api.signIn(body)
    const { token, services } = (data ?? {}) as { token?: unknown; services?: unknown }
    if (!error && typeof token === 'string' && token) {
      setToken(token)
      setServices(services)
      setDevUser(body.email)
      return { kind: 'ok' }
    }
    const noAnswer = !error ? !response?.ok : unreachable(error, response)
    return {
      kind: 'failed',
      unreachable: noAnswer,
      message: error ? apiFailureDetail(error) : 'the api returned no session token',
    }
  } catch (err) {
    return { kind: 'failed', unreachable: unreachable(err, undefined), message: apiFailureDetail(err) }
  }
}

/** The dev database's accounts, for the page. */
export async function requestAccounts(api: DevSignInApi): Promise<AccountsOutcome> {
  try {
    const { data, error, response } = await api.listAccounts()
    if (!error && data) {
      return {
        kind: 'ok',
        accounts: Array.isArray(data.accounts) ? data.accounts : [],
        roleChoices: Array.isArray(data.roleChoices) ? data.roleChoices : [],
      }
    }
    return {
      kind: 'failed',
      unreachable: error ? unreachable(error, response) : !response?.ok,
      message: error ? apiFailureDetail(error) : 'no answer',
    }
  } catch (err) {
    return { kind: 'failed', unreachable: unreachable(err, undefined), message: apiFailureDetail(err) }
  }
}
