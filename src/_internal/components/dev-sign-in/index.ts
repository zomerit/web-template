// Dev sign-in (RFC 0101). Import it dynamically, inside a `VITE_DEV_BYPASS_AUTH` check, so
// production bundles never carry it:
//   const { devSignIn } = await import('@internal/components/dev-sign-in')
export { devSignIn } from './dev-sign-in'
export { devSignInUnreachableMessage } from './until-api-answers'
export type { DevAccount, DevSignInApi, DevSignInBody, DevSignInResult } from './types'
