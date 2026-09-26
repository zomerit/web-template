import { describe, expect, it } from 'vitest'
import { resolveDevSignIn, suggestTestEmail, usableDefaultEmail, withoutDevParams } from './resolve-dev-sign-in'

const base = { token: undefined, devUser: undefined, webdriver: false, defaultEmail: 'owner@example.com' }
const q = (s: string) => new URLSearchParams(s)

describe('resolveDevSignIn', () => {
  it('?dev-as signs in as that email, even over a session', () => {
    expect(resolveDevSignIn({ ...base, search: q('dev-as=bob@example.test'), token: 't' })).toEqual({
      kind: 'sign-in',
      email: 'bob@example.test',
    })
  })

  it('ignores an invalid ?dev-as and falls to the next rule', () => {
    expect(resolveDevSignIn({ ...base, search: q('dev-as=nobody'), token: 't' })).toEqual({ kind: 'boot' })
  })

  it('?dev-sign-in shows the page even with a session', () => {
    expect(resolveDevSignIn({ ...base, search: q('dev-sign-in'), token: 't', devUser: 'a@x.io' })).toEqual({
      kind: 'page',
      lastUsed: 'a@x.io',
    })
  })

  it('boots on a session', () => {
    expect(resolveDevSignIn({ ...base, search: q(''), token: 't' })).toEqual({ kind: 'boot' })
  })

  it('signs a remembered user back in after a rejected token', () => {
    expect(resolveDevSignIn({ ...base, search: q(''), devUser: 'a@x.io', webdriver: true })).toEqual({
      kind: 'sign-in',
      email: 'a@x.io',
    })
  })

  it('signs a test driver in as the owner', () => {
    expect(resolveDevSignIn({ ...base, search: q(''), webdriver: true })).toEqual({
      kind: 'sign-in',
      email: 'owner@example.com',
    })
    expect(resolveDevSignIn({ ...base, search: q(''), webdriver: true, defaultEmail: undefined })).toEqual({
      kind: 'page',
      lastUsed: undefined,
    })
  })

  it('shows the page after a sign-out, even to a test driver', () => {
    expect(resolveDevSignIn({ ...base, search: q(''), webdriver: true, signedOut: true })).toEqual({
      kind: 'page',
      lastUsed: undefined,
    })
  })

  it('otherwise shows the page', () => {
    expect(resolveDevSignIn({ ...base, search: q('') })).toEqual({ kind: 'page', lastUsed: undefined })
  })
})

describe('withoutDevParams', () => {
  it('drops only the dev params, keeping path, other params and hash', () => {
    expect(withoutDevParams('https://app.test/orders/7?tab=x&dev-as=a%40b.io&dev-sign-in#y')).toBe('/orders/7?tab=x#y')
    expect(withoutDevParams('https://app.test/?dev-sign-in')).toBe('/')
  })
})

describe('usableDefaultEmail', () => {
  it('drops empty values and the env example placeholder', () => {
    expect(usableDefaultEmail(undefined)).toBeUndefined()
    expect(usableDefaultEmail('you@exampl.com')).toBeUndefined()
    expect(usableDefaultEmail(' owner@example.com ')).toBe('owner@example.com')
  })
})

describe('suggestTestEmail', () => {
  it('picks the lowest free user<n>', () => {
    expect(suggestTestEmail([])).toBe('user1@example.test')
    expect(suggestTestEmail(['User1@example.test', 'user3@example.test'])).toBe('user2@example.test')
  })
})
