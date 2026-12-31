export type DevAccount = {
  id: string
  email: string
  firstName?: string | null
  lastName?: string | null
  /** Names of the roles the account is in (RFC 0112); absent from an api without the access model. */
  roles?: string[]
  /** Absent for an ordinary account. An invited person has none yet: signing in makes it. */
  status?: 'suspended' | 'invited'
}

/** A role a new test user can be created into. */
export type DevRoleChoice = { key: string; name: string }

export type DevSignInBody = { email: string; firstName?: string; lastName?: string; roleKey?: string }

/** The shape of a generated-SDK call: `data` on success, `error` when the api answered with one. */
type ApiResult<T> = { data?: T | null; error?: unknown; response?: Response }

/**
 * The app's generated calls for `GET /auth/test/accounts` and `POST /auth/test`. Passed in, like
 * `startLogin`'s authorize-url call, because the generated SDK belongs to the app.
 */
export type DevSignInApi = {
  listAccounts: () => Promise<ApiResult<{ accounts?: DevAccount[]; roleChoices?: DevRoleChoice[] }>>
  signIn: (body: DevSignInBody) => Promise<ApiResult<{ token?: string; services?: string[] } | unknown>>
}

/** `signed-in`: boot the app. `unavailable`: no api answered — the caller decides what then. */
export type DevSignInResult = 'signed-in' | 'unavailable'
