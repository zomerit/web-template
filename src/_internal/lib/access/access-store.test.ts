import { beforeEach, describe, expect, it, vi } from 'vitest'

const me = vi.hoisted(() => vi.fn())
vi.mock('./access-api', () => ({ accessApi: { me } }))
const token = vi.hoisted(() => ({ value: 'tok-1' as string | undefined }))
vi.mock('../session-token', () => ({ getToken: () => token.value }))

import { checkAccess, ensureAccess, getAccessSnapshot, resetAccess } from './access-store'

const loaded = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  token.value = 'tok-1'
  me.mockReset()
  resetAccess()
})

describe('access store', () => {
  it('denies everything before it is ready', () => {
    expect(getAccessSnapshot().ready).toBe(false)
    expect(checkAccess('view', 'report')).toBe(false)
  })

  it('answers from the compiled access once loaded, deny winning', async () => {
    me.mockResolvedValue({
      roles: ['user'],
      compiled: {
        allow: [{ action: 'view', resource: 'report' }],
        deny: [{ action: 'view', resource: 'report/9' }],
      },
    })
    ensureAccess()
    expect(checkAccess('view', 'report/1')).toBe(false) // still loading
    await loaded()
    expect(getAccessSnapshot()).toMatchObject({ ready: true, roles: ['user'] })
    expect(checkAccess('view', 'report/1')).toBe(true)
    expect(checkAccess('view', 'report/9')).toBe(false)
    expect(checkAccess('edit', 'report/1')).toBe(false)
  })

  it('fetches once per token', async () => {
    me.mockResolvedValue({ roles: [], compiled: { allow: [], deny: [] } })
    ensureAccess()
    ensureAccess()
    await loaded()
    ensureAccess()
    expect(me).toHaveBeenCalledTimes(1)
    token.value = 'tok-2'
    ensureAccess()
    expect(me).toHaveBeenCalledTimes(2)
  })

  it('resets when there is no token', async () => {
    me.mockResolvedValue({ roles: ['admin'], compiled: { allow: [{ action: '*', resource: '*' }], deny: [] } })
    ensureAccess()
    await loaded()
    expect(checkAccess('edit', 'x')).toBe(true)
    token.value = undefined
    ensureAccess()
    expect(getAccessSnapshot().ready).toBe(false)
    expect(checkAccess('edit', 'x')).toBe(false)
  })

  it('stays denied, but ready, when the api has no access model', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    me.mockRejectedValue(new Error('404'))
    ensureAccess()
    await loaded()
    expect(getAccessSnapshot().ready).toBe(true)
    expect(checkAccess('view', 'report')).toBe(false)
  })
})
